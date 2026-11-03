import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Mic, MicOff, AlertCircle, CheckCircle2, Music2 } from "lucide-react";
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

export function ViolinTuner() {
  const [pitch, setPitch] = useState<number | null>(null);
  const [displayPitch, setDisplayPitch] = useState<number | null>(null);
  const [targetString, setTargetString] = useState<{
    name: string;
    freq: number;
  } | null>(null);
  const [selectedString, setSelectedString] = useState<InstrumentString | null>(null);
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

  // Sync ref with state for access in animation frame loop without stale closures
  useEffect(() => {
    selectedStringRef.current = selectedString;
  }, [selectedString]);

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
    // If already active, cleanly stop first
    stopListening();

    setError(null);
    setIsRequestingMic(true);
    setFeedbackMessage("Requesting microphone permission...");

    try {
      // 1. Request microphone stream with clean musical audio settings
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
        // Fallback for browsers or devices that reject specific audio constraints
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      mediaStreamRef.current = stream;

      // 2. Initialise AudioContext
      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      audioContextRef.current = audioCtx;

      // Ensure context is resumed (browser autoplay policy)
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      // 3. Connect pipeline
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048; // 2048 samples: ~42.6ms at 48kHz, optimal for G3-E5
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
          : "Listening for violin string..."
      );

      // Pre-allocated buffer for time-domain audio samples
      const buffer = new Float32Array(analyser.fftSize);

      const processAudio = () => {
        if (!isListeningRef.current) return;

        analyser.getFloatTimeDomainData(buffer);
        const sampleRate = audioCtx.sampleRate;

        // Perform YIN fundamental frequency detection
        // Software noise cancellation adjusts threshold and RMS gate based on user preference
        const yinResult = detectPitchYIN(buffer, sampleRate, {
          minFreq: 150, // Lowest violin fundamental (G3 is 196 Hz, allowing for very flat tuning)
          maxFreq: 1800, // Highest violin range
          threshold: noiseCancellation ? 0.12 : 0.16,
          minRms: noiseCancellation ? 0.022 : 0.015,
        });

        const now = Date.now();

        if (yinResult && yinResult.confidence >= (noiseCancellation ? 0.8 : 0.72)) {
          lastDetectionTimeRef.current = now;
          const rawPitch = yinResult.frequency;

          // Smooth pitch display with EMA for responsiveness without jitter
          if (smoothedPitchRef.current === null) {
            smoothedPitchRef.current = rawPitch;
          } else {
            smoothedPitchRef.current += (rawPitch - smoothedPitchRef.current) * 0.35;
          }
          const currentPitch = smoothedPitchRef.current;
          setPitch(currentPitch);
          setDisplayPitch(rawPitch);

          // Identify target: manual string selection or closest orchestra reference
          let target: { name: string; freq: number };
          const manual = selectedStringRef.current;

          if (manual) {
            target = manual;
          } else {
            // Auto detection: find closest standard violin string
            const closestOpen = getClosestString(currentPitch, INSTRUMENTS.Violin);
            const centsFromOpen = Math.abs(centsOffFromPitch(currentPitch, closestOpen.freq));

            // If within 175 cents of an open string, lock to that string; otherwise show chromatic note
            if (centsFromOpen <= 175) {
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

          // Calculate mathematically exact cents deviation
          const rawCents = centsOffFromPitch(currentPitch, target.freq);

          // Smooth cents for meter movement
          const deltaCents = rawCents - smoothedCentsRef.current;
          if (Math.abs(deltaCents) > 40) {
            // Rapid pitch or note change: jump immediately
            smoothedCentsRef.current = rawCents;
          } else {
            smoothedCentsRef.current += deltaCents * 0.35;
          }

          const currentCents = smoothedCentsRef.current;
          setCents(currentCents);

          // Determine status based on configurable tolerance (±5 cents)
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
          // If no usable pitch detected for 1.4s, return to waiting state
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
                : "Listening for violin string..."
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

  return (
    <div className="flex flex-col items-center justify-between p-4 min-h-full space-y-4 pb-20 select-none">
      {/* Header */}
      <div className="text-center space-y-1">
        <div className="flex items-center justify-center gap-2">
          <Music2 size={24} className="text-[var(--primary)]" />
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--primary)]">
            Violin Tuner
          </h2>
        </div>
        <p className="text-gray-500 dark:text-gray-400 text-xs">
          Orchestra Standard (A4 = 440 Hz) • {selectedString ? `Tuning ${selectedString.name} String` : "Auto String Detection"}
        </p>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 p-3 rounded-xl flex items-center gap-3 w-full max-w-sm text-sm">
          <AlertCircle size={20} className="shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* String Selection Buttons */}
      <div className="flex justify-center gap-2 w-full max-w-xs">
        <button
          onClick={() => setSelectedString(null)}
          className={`py-2 px-3 rounded-xl font-semibold transition-all text-xs cursor-pointer ${
            selectedString === null
              ? "bg-[var(--primary)] text-white shadow-md shadow-blue-500/20"
              : "bg-[var(--surface)] border border-[var(--border)] text-gray-600 dark:text-gray-300 hover:border-gray-400"
          }`}
        >
          Auto
        </button>
        {INSTRUMENTS.Violin.map((str) => {
          const isActive = selectedString
            ? selectedString.name === str.name
            : targetString?.name === str.name && pitch !== null;
          return (
            <button
              key={str.name}
              onClick={() => setSelectedString(str)}
              className={`flex flex-col items-center justify-center w-11 h-11 rounded-full border-2 transition-all duration-200 cursor-pointer ${
                isActive
                  ? "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--primary)] font-bold scale-110 shadow-md shadow-blue-500/30"
                  : "border-[var(--border)] bg-[var(--surface)] text-gray-500 hover:border-gray-400 dark:hover:border-gray-600"
              }`}
              title={`${str.name} (${str.freq} Hz)`}
            >
              <span className="text-sm font-bold">{str.name}</span>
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
          className={`w-16 h-16 rounded-full flex items-center justify-center shadow-xl transition-all duration-300 cursor-pointer ${
            isListening
              ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/30 scale-105"
              : "bg-[var(--primary)] hover:bg-blue-600 text-white shadow-blue-500/30 hover:scale-105"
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
