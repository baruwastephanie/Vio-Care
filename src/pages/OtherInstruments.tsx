import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Mic, MicOff, AlertCircle, ChevronDown } from "lucide-react";
import { INSTRUMENTS, getClosestString } from "../lib/pitch";
import { NullMeter } from "../components/NullMeter";
import { useStore } from "../store/useStore";

type InstrumentName = keyof typeof INSTRUMENTS;

export function OtherInstruments() {
  const [selectedInstrument, setSelectedInstrument] =
    useState<InstrumentName>("Guitar");
  const [selectedString, setSelectedString] = useState<{
    name: string;
    freq: number;
  } | null>(null);

  const [pitch, setPitch] = useState<number | null>(null);
  const [cents, setCents] = useState<number>(0);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const goodFramesRef = useRef<number>(0);
  const totalFramesRef = useRef<number>(0);

  const { noiseCancellation, addHistory } = useStore();

  const stopListening = () => {
    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    if (isListening && startTimeRef.current) {
      const duration = (Date.now() - startTimeRef.current) / 1000;
      if (duration > 5) {
        const score =
          totalFramesRef.current > 0
            ? Math.round((goodFramesRef.current / totalFramesRef.current) * 100)
            : 0;
        addHistory({
          date: new Date().toISOString(),
          instrument: selectedInstrument,
          duration,
          score,
        });
      }
    }

    setIsListening(false);
    setPitch(null);
    setCents(0);
  };

  const startListening = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: noiseCancellation,
          noiseSuppression: noiseCancellation,
          autoGainControl: noiseCancellation,
        },
      });

      const audioContext = new (
        window.AudioContext || (window as any).webkitAudioContext
      )();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      sourceRef.current = source;
      setIsListening(true);
      setError(null);

      startTimeRef.current = Date.now();
      goodFramesRef.current = 0;
      totalFramesRef.current = 0;

      const bufferLength = analyser.fftSize;
      const buffer = new Float32Array(bufferLength);

      const updatePitch = () => {
        analyser.getFloatTimeDomainData(buffer);
        let SIZE = buffer.length;
        let rms = 0;
        for (let i = 0; i < SIZE; i++) rms += buffer[i] * buffer[i];
        rms = Math.sqrt(rms / SIZE);

        if (rms > 0.01) {
          let r1 = 0,
            r2 = SIZE - 1,
            thres = 0.2;
          for (let i = 0; i < SIZE / 2; i++)
            if (Math.abs(buffer[i]) < thres) {
              r1 = i;
              break;
            }
          for (let i = 1; i < SIZE / 2; i++)
            if (Math.abs(buffer[SIZE - i]) < thres) {
              r2 = SIZE - i;
              break;
            }

          let buf = buffer.slice(r1, r2);
          SIZE = buf.length;
          const c = new Array(SIZE).fill(0);
          for (let i = 0; i < SIZE; i++) {
            for (let j = 0; j < SIZE - i; j++) {
              c[i] = c[i] + buf[j] * buf[j + i];
            }
          }

          let d = 0;
          while (c[d] > c[d + 1]) d++;
          let maxval = -1,
            maxpos = -1;
          for (let i = d; i < SIZE; i++) {
            if (c[i] > maxval) {
              maxval = c[i];
              maxpos = i;
            }
          }
          let T0 = maxpos;
          let x1 = c[T0 - 1],
            x2 = c[T0],
            x3 = c[T0 + 1];
          let a = (x1 + x3 - 2 * x2) / 2;
          let b = (x3 - x1) / 2;
          if (a) T0 = T0 - b / (2 * a);

          const acPitch = audioContext.sampleRate / T0;

          if (acPitch > 20 && acPitch < 2000) {
            setPitch(acPitch);

            const target =
              selectedString ||
              getClosestString(acPitch, INSTRUMENTS[selectedInstrument]);
            const centsOff = Math.floor(
              (1200 * Math.log(acPitch / target.freq)) / Math.log(2),
            );
            setCents(centsOff);

            totalFramesRef.current++;
            if (Math.abs(centsOff) <= 15) {
              goodFramesRef.current++;
            }
          }
        }

        rafIdRef.current = requestAnimationFrame(updatePitch);
      };

      updatePitch();
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setError(
        "Microphone access denied. Please allow microphone permissions.",
      );
      setIsListening(false);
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
  }, [selectedInstrument]);

  return (
    <div className="flex flex-col items-center justify-start p-6 h-full space-y-6 overflow-y-auto">
      <div className="text-center space-y-2 w-full">
        <h2 className="text-3xl font-bold tracking-tight text-[var(--secondary)]">
          Others
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          Manual Selection
        </p>
      </div>

      {error && (
        <div className="bg-red-100 text-red-700 p-4 rounded-xl flex items-center gap-3 w-full">
          <AlertCircle size={20} />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Instrument Selector */}
      <div className="w-full relative">
        <select
          value={selectedInstrument}
          onChange={(e) =>
            setSelectedInstrument(e.target.value as InstrumentName)
          }
          className="w-full appearance-none bg-[var(--surface)] border border-[var(--border)] rounded-xl px-4 py-3 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--foreground)]"
        >
          {Object.keys(INSTRUMENTS)
            .filter((i) => i !== "Violin")
            .map((inst) => (
              <option key={inst} value={inst}>
                {inst.replace(/([A-Z])/g, " $1").trim()}
              </option>
            ))}
        </select>
        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
      </div>

      {/* String Selector */}
      <div className="w-full grid grid-cols-4 gap-2">
        <button
          onClick={() => setSelectedString(null)}
          className={`py-2 rounded-lg font-medium transition-colors text-sm ${
            selectedString === null
              ? "bg-[var(--primary)] text-white"
              : "bg-[var(--surface)] border border-[var(--border)] text-gray-600 dark:text-gray-300"
          }`}
        >
          Auto
        </button>
        {INSTRUMENTS[selectedInstrument].map((str) => (
          <button
            key={str.name}
            onClick={() => setSelectedString(str)}
            className={`py-2 rounded-lg font-medium transition-colors text-sm ${
              selectedString?.name === str.name
                ? "bg-[var(--secondary)] text-white"
                : "bg-[var(--surface)] border border-[var(--border)] text-gray-600 dark:text-gray-300"
            }`}
          >
            {str.name}
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center justify-center w-full max-w-xs aspect-square bg-[var(--surface)] rounded-full shadow-[0_0_40px_rgba(0,0,0,0.05)] dark:shadow-[0_0_40px_rgba(255,255,255,0.02)] border border-[var(--border)] relative overflow-hidden mt-4">
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {selectedString ? (
            <div className="text-7xl font-bold font-sans tracking-tighter text-[var(--foreground)]">
              {selectedString.name}
            </div>
          ) : pitch ? (
            <motion.div
              key={
                getClosestString(pitch, INSTRUMENTS[selectedInstrument]).name
              }
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-7xl font-bold font-sans tracking-tighter text-[var(--foreground)]"
            >
              {getClosestString(pitch, INSTRUMENTS[selectedInstrument]).name}
            </motion.div>
          ) : (
            <div className="text-5xl font-bold text-gray-300 dark:text-gray-700">
              --
            </div>
          )}
          <div className="text-sm font-mono text-gray-500 mt-2">
            {pitch ? `${pitch.toFixed(1)} Hz` : "0.0 Hz"}
          </div>
        </div>
      </div>

      <NullMeter cents={cents} isActive={isListening && pitch !== null} />

      <button
        onClick={isListening ? stopListening : startListening}
        className={`mt-4 w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 ${
          isListening
            ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/30"
            : "bg-[var(--secondary)] hover:bg-[#70380f] text-white shadow-orange-500/30"
        }`}
      >
        {isListening ? <MicOff size={28} /> : <Mic size={28} />}
      </button>
    </div>
  );
}
