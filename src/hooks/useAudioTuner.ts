import { useState, useEffect, useRef, useCallback } from "react";
import {
  autoCorrelate,
  getClosestString,
  centsOffFromPitch,
} from "../lib/pitch";
import { useStore } from "../store/useStore";

export function useAudioTuner(
  instrumentStrings: { name: string; freq: number }[],
) {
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
  const { noiseCancellation } = useStore();

  const stopListening = useCallback(() => {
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
    setIsListening(false);
    setPitch(null);
    setClosestNote(null);
    setCents(0);
  }, []);

  const startListening = useCallback(async () => {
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

      const bufferLength = analyser.fftSize;
      const buffer = new Float32Array(bufferLength);

      const updatePitch = () => {
        analyser.getFloatTimeDomainData(buffer);
        const acPitch = autoCorrelate(buffer, audioContext.sampleRate);

        if (acPitch !== -1) {
          setPitch(acPitch);
          const closest = getClosestString(acPitch, instrumentStrings);
          setClosestNote(closest);
          const centsOff = centsOffFromPitch(
            acPitch,
            12 * (Math.log(closest.freq / 440) / Math.log(2)) + 69,
          );
          setCents(centsOff);
        } else {
          // setPitch(null);
          // Keep last known pitch for a smoother UI, or clear it
        }

        rafIdRef.current = requestAnimationFrame(updatePitch);
      };

      updatePitch();
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setError("Microphone access denied or unavailable.");
      setIsListening(false);
    }
  }, [instrumentStrings, noiseCancellation]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    pitch,
    closestNote,
    cents,
    isListening,
    startListening,
    stopListening,
    error,
  };
}
