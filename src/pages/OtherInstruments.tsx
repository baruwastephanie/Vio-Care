import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Mic, MicOff, AlertCircle, ChevronDown, CheckCircle2, Music } from "lucide-react";
import {
  INSTRUMENTS,
  InstrumentString,
  detectPitchYIN,
  centsOffFromPitch,
  getClosestString,
  noteFromPitch,
  TUNING_TOLERANCE_CENTS,
} from "../lib/pitch";
import { NullMeter } from "../components/NullMeter";
import { useStore } from "../store/useStore";

type InstrumentName = keyof typeof INSTRUMENTS;

export function OtherInstruments() {
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentName>("Guitar");
  const [selectedString, setSelectedString] = useState<InstrumentString | null>(null);
  const [targetString, setTargetString] = useState<{ name: string; freq: number } | null>(null);

  const [pitch, setPitch] = useState<number | null>(null);
  const [displayPitch, setDisplayPitch] = useState<number | null>(null);
  const [cents, setCents] = useState<number>(0);
  const [isListening, setIsListening] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [tuningStatus, setTuningStatus] = useState<"idle" | "listening" | "flat" | "in-tune" | "sharp">("idle");
  const [feedbackMessage, setFeedbackMessage] = useState<string>("Tap microphone to start tuning");
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const lastDetectionTimeRef = useRef<number>(0);
  const smoothedCentsRef = useRef<number>(0);
  const smoothedPitchRef = useRef<number | null>(null);
  const isListeningRef = useRef<boolean>(false);
  const selectedStringRef = useRef<InstrumentString | null>(null);
  const selectedInstrumentRef = useRef<InstrumentName>("Guitar");

  useEffect(() => {
    selectedStringRef.current = selectedString;
  }, [selectedString]);

  useEffect(() => {
    selectedInstrumentRef.current = selectedInstrument;
  }, [selectedInstrument]);

  const { noiseCancellation } = useStore();

  const stopListening = () => {
    isListeningRef.current = false;

    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (audioContextRef.current) {
      if (audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
      audioContextRef.current = null;
    }

    analyserRef.current = null;
    smoothedPitchRef.current = null;
    smoothedCentsRef.current = 0;

    setIsListening(false);
    setIsRequestingMic(false);
    setPitch(null);
    setDisplayPitch(null);
    setCents(0);
    setTuningStatus("idle");
    setFeedbackMessage("Tap microphone to start tuning");
  };

  const startListening = async () => {
    stopListening();

    setError(null);
    setIsRequestingMic(true);
    setFeedbackMessage("Requesting microphone permission...");

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      mediaStreamRef.current = stream;

      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      audioContextRef.current = audioCtx;

      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      analyserRef.current = analyser;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      sourceRef.current = source;

      isListeningRef.current = true;
      setIsListening(true);
      setIsRequestingMic(false);
      setTuningStatus("listening");
      setFeedbackMessage(
        selectedStringRef.current
          ? `Listening for ${selectedStringRef.current.name} string...`
          : `Listening for ${selectedInstrument}...`
      );

      const buffer = new Float32Array(analyser.fftSize);

      const processAudio = () => {
        if (!isListeningRef.current) return;

        analyser.getFloatTimeDomainData(buffer);
        const sampleRate = audioCtx.sampleRate;

        // Minimum frequency threshold accommodates double bass (40 Hz) and cello (65 Hz)
        const currentInst = selectedInstrumentRef.current;
        const minExpectedFreq = currentInst === "DoubleBass" ? 35 : currentInst === "Cello" ? 55 : 70;

        const yinResult = detectPitchYIN(buffer, sampleRate, {
          minFreq: minExpectedFreq,
          maxFreq: 1500,
          threshold: noiseCancellation ? 0.12 : 0.16,
          minRms: noiseCancellation ? 0.022 : 0.015,
        });

        const now = Date.now();

        if (yinResult && yinResult.confidence >= (noiseCancellation ? 0.8 : 0.72)) {
          lastDetectionTimeRef.current = now;
          const rawPitch = yinResult.frequency;

          if (smoothedPitchRef.current === null) {
            smoothedPitchRef.current = rawPitch;
          } else {
            smoothedPitchRef.current += (rawPitch - smoothedPitchRef.current) * 0.35;
          }
          const currentPitch = smoothedPitchRef.current;
          setPitch(currentPitch);
          setDisplayPitch(rawPitch);

          let target: { name: string; freq: number };
          const manual = selectedStringRef.current;

          if (manual) {
            target = manual;
          } else {
            const instStrings = INSTRUMENTS[currentInst] || INSTRUMENTS.Guitar;
            const closestOpen = getClosestString(currentPitch, instStrings);
            const centsFromOpen = Math.abs(centsOffFromPitch(currentPitch, closestOpen.freq));

            if (centsFromOpen <= 180) {
              target = closestOpen;
            } else {
              const chromatic = noteFromPitch(currentPitch);
              if (chromatic) {
                target = { name: chromatic.fullName, freq: chromatic.targetFreq };
              } else {
                target = closestOpen;
              }
            }
          }

          setTargetString(target);

          const rawCents = centsOffFromPitch(currentPitch, target.freq);

          const deltaCents = rawCents - smoothedCentsRef.current;
          if (Math.abs(deltaCents) > 40) {
            smoothedCentsRef.current = rawCents;
          } else {
            smoothedCentsRef.current += deltaCents * 0.35;
          }

          const currentCents = smoothedCentsRef.current;
          setCents(currentCents);

          if (Math.abs(currentCents) <= TUNING_TOLERANCE_CENTS) {
            setTuningStatus("in-tune");
            setFeedbackMessage(`${target.name} — In tune! Perfect`);
          } else if (currentCents < -TUNING_TOLERANCE_CENTS) {
            setTuningStatus("flat");
            const amt = Math.abs(Math.round(currentCents));
            setFeedbackMessage(`${target.name} — ${amt}¢ flat (tighten string)`);
          } else {
            setTuningStatus("sharp");
            const amt = Math.abs(Math.round(currentCents));
            setFeedbackMessage(`${target.name} — ${amt}¢ sharp (loosen string)`);
          }
        } else {
          if (now - lastDetectionTimeRef.current > 1400) {
            setTuningStatus("listening");
            setPitch(null);
            setDisplayPitch(null);
            smoothedPitchRef.current = null;
            smoothedCentsRef.current = 0;
            setCents(0);
            setFeedbackMessage(
              selectedStringRef.current
                ? `Listening for ${selectedStringRef.current.name} string...`
                : `Listening for ${selectedInstrument}...`
            );
          }
        }

        rafIdRef.current = requestAnimationFrame(processAudio);
      };

      rafIdRef.current = requestAnimationFrame(processAudio);
    } catch (err) {
      console.error("Microphone access error:", err);
      let errMsg = "Microphone access denied. Please allow microphone permission.";
      if (err instanceof DOMException) {
        if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
          errMsg = "No microphone found on this device.";
        } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
          errMsg = "Microphone is in use by another application.";
        }
      }
      setError(errMsg);
      setIsListening(false);
      setIsRequestingMic(false);
      setTuningStatus("idle");
      setFeedbackMessage("Microphone unavailable");
    }
  };

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  // Reset selected string when instrument changes
  useEffect(() => {
    setSelectedString(null);
    setTargetString(null);
  }, [selectedInstrument]);

  return (
    <div className="flex flex-col items-center justify-between p-4 min-h-full space-y-4 pb-20 select-none">
      {/* Header */}
      <div className="text-center space-y-1">
        <div className="flex items-center justify-center gap-2">
          <Music size={24} className="text-[var(--secondary)]" />
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--secondary)]">
            Other Strings
          </h2>
        </div>
        <p className="text-gray-500 dark:text-gray-400 text-xs">
          Orchestra & Fretted Instruments
        </p>
      </div>

      {error && (
        <div className="bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 p-3 rounded-xl flex items-center gap-3 w-full max-w-sm text-sm">
          <AlertCircle size={20} className="shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Instrument Selector Dropdown */}
      <div className="w-full max-w-xs relative">
        <select
          value={selectedInstrument}
          onChange={(e) =>
            setSelectedInstrument(e.target.value as InstrumentName)
          }
          className="w-full appearance-none bg-[var(--surface)] border border-[var(--border)] rounded-xl px-4 py-2.5 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--secondary)] text-[var(--foreground)] shadow-sm cursor-pointer"
        >
          {Object.keys(INSTRUMENTS)
            .filter((i) => i !== "Violin")
            .map((inst) => (
              <option key={inst} value={inst}>
                {inst.replace(/([A-Z])/g, " $1").trim()}
              </option>
            ))}
        </select>
        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" size={18} />
      </div>

      {/* String Selection Grid */}
      <div className="w-full max-w-xs grid grid-cols-4 sm:grid-cols-5 gap-1.5">
        <button
          onClick={() => setSelectedString(null)}
          className={`py-2 rounded-xl font-semibold transition-all text-xs cursor-pointer ${
            selectedString === null
              ? "bg-[var(--secondary)] text-white shadow-md shadow-orange-500/20"
              : "bg-[var(--surface)] border border-[var(--border)] text-gray-600 dark:text-gray-300 hover:border-gray-400"
          }`}
        >
          Auto
        </button>
        {INSTRUMENTS[selectedInstrument]?.map((str) => {
          const isActive = selectedString
            ? selectedString.name === str.name
            : targetString?.name === str.name && pitch !== null;
          return (
            <button
              key={str.name}
              onClick={() => setSelectedString(str)}
              className={`py-2 rounded-xl font-semibold transition-all text-xs cursor-pointer ${
                isActive
                  ? "bg-[var(--secondary)] text-white shadow-md shadow-orange-500/30 scale-105"
                  : "bg-[var(--surface)] border border-[var(--border)] text-gray-600 dark:text-gray-300 hover:border-gray-400"
              }`}
              title={`${str.name} (${str.freq} Hz)`}
            >
              {str.name}
            </button>
          );
        })}
      </div>

      {/* Note & Frequency Central Display */}
      <div className="flex flex-col items-center justify-center w-48 h-48 rounded-full bg-[var(--surface)] shadow-[0_4px_30px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_30px_rgba(255,255,255,0.02)] border-2 border-[var(--border)] relative overflow-hidden shrink-0">
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <AnimatePresence mode="wait">
            {targetString && pitch !== null ? (
              <motion.div
                key={targetString.name}
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="text-6xl font-black font-sans tracking-tight text-[var(--foreground)]"
              >
                {targetString.name}
              </motion.div>
            ) : selectedString ? (
              <div className="text-5xl font-extrabold text-gray-400 dark:text-gray-500">
                {selectedString.name}
              </div>
            ) : (
              <div className="text-5xl font-light text-gray-300 dark:text-gray-700">
                --
              </div>
            )}
          </AnimatePresence>

          <div className="text-xs font-mono text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1.5">
            {displayPitch ? (
              <>
                <span className="font-semibold text-[var(--foreground)]">{displayPitch.toFixed(1)} Hz</span>
                {targetString && (
                  <span className="text-gray-400">/ {targetString.freq.toFixed(1)} Hz</span>
                )}
              </>
            ) : selectedString ? (
              <span>Target: {selectedString.freq.toFixed(1)} Hz</span>
            ) : (
              <span>0.0 Hz</span>
            )}
          </div>
        </div>
      </div>

      {/* Real-time Null Meter */}
      <NullMeter
        cents={cents}
        isActive={isListening && pitch !== null}
        tuningStatus={tuningStatus}
      />

      {/* Real-time Status / Guidance Text */}
      <div className="text-center min-h-[2.5rem] flex items-center justify-center px-4">
        <p
          className={`text-sm font-medium transition-colors ${
            tuningStatus === "in-tune"
              ? "text-green-600 dark:text-green-400 font-semibold"
              : tuningStatus === "flat"
              ? "text-blue-600 dark:text-blue-400"
              : tuningStatus === "sharp"
              ? "text-orange-600 dark:text-orange-400"
              : "text-gray-500 dark:text-gray-400"
          }`}
        >
          {tuningStatus === "in-tune" && <CheckCircle2 size={16} className="inline mr-1.5 -mt-0.5" />}
          {feedbackMessage}
        </p>
      </div>

      {/* Microphone Start/Stop Control Button */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          onClick={isListening ? stopListening : startListening}
          disabled={isRequestingMic}
          className={`mt-1 w-16 h-16 rounded-full flex items-center justify-center shadow-xl transition-all duration-300 cursor-pointer ${
            isListening
              ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/30 scale-105"
              : "bg-[var(--secondary)] hover:bg-[#70380f] text-white shadow-orange-500/30 hover:scale-105"
          } ${isRequestingMic ? "opacity-75 cursor-wait" : ""}`}
          title={isListening ? "Stop listening" : "Start tuning"}
        >
          {isListening ? <MicOff size={28} /> : <Mic size={28} />}
        </button>
        <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
          {isListening ? "Listening Active" : "Start Tuning"}
        </span>
      </div>
    </div>
  );
}
