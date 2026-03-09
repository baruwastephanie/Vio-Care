import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Mic, MicOff, AlertCircle } from "lucide-react";
import { INSTRUMENTS, getClosestString } from "../lib/pitch";
import { NullMeter } from "../components/NullMeter";
import { useStore } from "../store/useStore";

export function ViolinTuner() {
  const [pitch, setPitch] = useState<number | null>(null);
  const [closestNote, setClosestNote] = useState<{
    name: string;
    freq: number;
  } | null>(null);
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
          instrument: "Violin",
          duration,
          score,
        });
      }
    }

    setIsListening(false);
    setPitch(null);
    setClosestNote(null);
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

          if (acPitch > 50 && acPitch < 2000) {
            setPitch(acPitch);
            const closest = getClosestString(acPitch, INSTRUMENTS.Violin);
            setClosestNote(closest);
            const centsOff = Math.floor(
              (1200 * Math.log(acPitch / closest.freq)) / Math.log(2),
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

  return (
    <div className="flex flex-col items-center justify-center p-6 h-full space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-[var(--primary)]">
          Violin Tuner
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          Automatic String Detection
        </p>
      </div>

      {error && (
        <div className="bg-red-100 text-red-700 p-4 rounded-xl flex items-center gap-3 w-full">
          <AlertCircle size={20} />
          <span className="text-sm">{error}</span>
        </div>
      )}

      <div className="flex flex-col items-center justify-center w-full max-w-xs aspect-square bg-[var(--surface)] rounded-full shadow-[0_0_40px_rgba(0,0,0,0.05)] dark:shadow-[0_0_40px_rgba(255,255,255,0.02)] border border-[var(--border)] relative overflow-hidden">
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {closestNote ? (
            <motion.div
              key={closestNote.name}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-7xl font-bold font-sans tracking-tighter text-[var(--foreground)]"
            >
              {closestNote.name}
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
        className={`mt-8 w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 ${
          isListening
            ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/30"
            : "bg-[var(--primary)] hover:bg-blue-700 text-white shadow-blue-500/30"
        }`}
      >
        {isListening ? <MicOff size={28} /> : <Mic size={28} />}
      </button>
    </div>
  );
}
