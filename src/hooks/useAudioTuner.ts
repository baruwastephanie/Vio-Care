import { useState, useEffect, useRef, useCallback } from "react";
import {
  detectPitchYIN,
  getClosestString,
  centsOffFromPitch,
  InstrumentString,
} from "../lib/pitch";
import { useStore } from "../store/useStore";

export function useAudioTuner(
  instrumentStrings: InstrumentString[],
) {
  const [pitch, setPitch] = useState<number | null>(null);
  const [closestNote, setClosestNote] = useState<InstrumentString | null>(null);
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
      audioContextRef.current.close().catch(() => {});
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
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      }).catch(async () => {
        return await navigator.mediaDevices.getUserMedia({ audio: true });
      });

      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioContext = new AudioContextClass();
      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }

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
        const result = detectPitchYIN(buffer, audioContext.sampleRate, {
          threshold: noiseCancellation ? 0.12 : 0.16,
          minRms: noiseCancellation ? 0.022 : 0.015,
        });

        if (result && result.confidence >= 0.75) {
          const acPitch = result.frequency;
          setPitch(acPitch);
          const closest = getClosestString(acPitch, instrumentStrings);
          setClosestNote(closest);
          const centsOff = centsOffFromPitch(acPitch, closest.freq);
          setCents(centsOff);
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
