import { useState, useEffect, useRef } from "react";
import { Square, Mic, MicOff, Volume2, VolumeX, Menu, X, Trash2 } from "lucide-react";
import { useStore } from "../store/useStore";
import { saveRecording, getRecordings, deleteRecording, Recording } from "../lib/recordings";

function RecordingItem({ rec, onDelete }: { key?: string, rec: Recording, onDelete: (id: string) => Promise<void> | void }) {
  const [url, setUrl] = useState<string>("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(rec.audioBlob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [rec.audioBlob]);

  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col gap-3">
      <div className="flex justify-between items-center">
        <span className="font-medium text-[var(--foreground)]">
          {new Date(rec.date).toLocaleString()}
        </span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">
            {Math.floor(rec.duration / 60)}:{(Math.floor(rec.duration % 60)).toString().padStart(2, '0')}
          </span>
          <button 
            onClick={() => onDelete(rec.id)}
            className="text-red-500 hover:text-red-600 p-1"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>
      {url && (
        <audio 
          src={url} 
          controls 
          className="w-full h-10" 
        />
      )}
    </div>
  );
}

export function Recorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [showRecordingsMenu, setShowRecordingsMenu] = useState(false);
  const [recordingsList, setRecordingsList] = useState<Recording[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const metronomeIntervalRef = useRef<number | null>(null);
  const recordingStartTimeRef = useRef<number | null>(null);

  const { noiseCancellation } = useStore();

  useEffect(() => {
    loadRecordings();
  }, []);

  const loadRecordings = async () => {
    const recs = await getRecordings();
    setRecordingsList(recs);
  };

  const handleDeleteRecording = async (id: string) => {
    await deleteRecording(id);
    loadRecordings();
  };

  const drawWaveform = () => {
    if (!canvasRef.current || !analyserRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      rafIdRef.current = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(dataArray);

      ctx.fillStyle = document.documentElement.classList.contains("dark")
        ? "#1E1E1E"
        : "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.lineWidth = 2;
      ctx.strokeStyle = "#2563EB"; // Primary blue
      ctx.beginPath();

      const sliceWidth = (canvas.width * 1.0) / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    };

    draw();
  };

  const startRecording = async () => {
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
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      recordingStartTimeRef.current = Date.now();

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: "audio/webm",
        });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

        const duration = recordingStartTimeRef.current
          ? (Date.now() - recordingStartTimeRef.current) / 1000
          : 0;

        const newRec: Recording = {
          id: Date.now().toString(),
          date: new Date().toISOString(),
          duration,
          audioBlob
        };
        await saveRecording(newRec);
        loadRecordings();
      };

      mediaRecorder.start();
      setIsRecording(true);
      drawWaveform();
    } catch (err) {
      console.error("Error starting recording:", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream
        .getTracks()
        .forEach((track) => track.stop());
    }
    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    setIsRecording(false);
  };

  // Metronome logic
  useEffect(() => {
    if (metronomeOn) {
      const audioCtx = new (
        window.AudioContext || (window as any).webkitAudioContext
      )();
      const playClick = () => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.value = 800;
        gain.gain.setValueAtTime(1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          audioCtx.currentTime + 0.1,
        );
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.1);
      };

      const interval = (60 / bpm) * 1000;
      metronomeIntervalRef.current = window.setInterval(playClick, interval);

      return () => {
        if (metronomeIntervalRef.current)
          clearInterval(metronomeIntervalRef.current);
        audioCtx.close();
      };
    } else {
      if (metronomeIntervalRef.current)
        clearInterval(metronomeIntervalRef.current);
    }
  }, [metronomeOn, bpm]);

  return (
    <div className="flex flex-col items-center p-6 min-h-full space-y-8 pb-12 relative">
      {/* Header with Hamburger Menu */}
      <div className="w-full flex items-center justify-between relative">
        <div className="w-10"></div> {/* Spacer for centering */}
        <div className="text-center space-y-1">
          <h2 className="text-3xl font-bold tracking-tight text-red-500">
            Studio
          </h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Record & Practice
          </p>
        </div>
        <button 
          onClick={() => setShowRecordingsMenu(true)}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground)] hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* Recordings Menu Overlay */}
      {showRecordingsMenu && (
        <div className="absolute inset-0 z-50 bg-[var(--background)] flex flex-col p-6 overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-2xl font-bold text-[var(--foreground)]">Recordings</h3>
            <button 
              onClick={() => setShowRecordingsMenu(false)}
              className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors"
            >
              <X size={24} />
            </button>
          </div>
          
          {recordingsList.length === 0 ? (
            <div className="text-center text-gray-500 mt-10">
              No recordings yet.
            </div>
          ) : (
            <div className="space-y-4">
              {recordingsList.map((rec) => (
                <RecordingItem key={rec.id} rec={rec} onDelete={handleDeleteRecording} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Waveform Visualizer */}
      <div className="w-full h-40 bg-[var(--surface)] rounded-2xl border border-[var(--border)] overflow-hidden shadow-inner relative">
        <canvas
          ref={canvasRef}
          width={400}
          height={160}
          className="w-full h-full"
        />
        {!isRecording && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/5 dark:bg-white/5 backdrop-blur-[1px]">
            <span className="text-sm font-medium text-gray-500">
              Ready to record
            </span>
          </div>
        )}
      </div>

      {/* Metronome Controls */}
      <div className="w-full bg-[var(--surface)] p-4 rounded-2xl border border-[var(--border)] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMetronomeOn(!metronomeOn)}
              className={`p-2 rounded-lg transition-colors ${
                metronomeOn
                  ? "bg-[var(--primary)] text-white"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-500"
              }`}
            >
              {metronomeOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
            <span className="font-medium">Metronome</span>
          </div>
          <span className="font-mono font-bold text-lg">{bpm} BPM</span>
        </div>
        <input
          type="range"
          min="40"
          max="240"
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          className="w-full accent-[var(--primary)]"
        />
      </div>

      {/* Recording Controls */}
      <div className="flex items-center justify-center gap-6 mt-auto">
        <button
          onClick={isRecording ? stopRecording : startRecording}
          className={`w-20 h-20 rounded-full flex items-center justify-center shadow-xl transition-all duration-300 ${
            isRecording
              ? "bg-red-500 hover:bg-red-600 text-white animate-pulse shadow-red-500/40"
              : "bg-[var(--surface)] border-2 border-[var(--border)] hover:border-red-500 text-red-500"
          }`}
        >
          {isRecording ? (
            <Square size={32} fill="currentColor" />
          ) : (
            <Mic size={32} />
          )}
        </button>
      </div>

      {/* Playback */}
      {audioUrl && !isRecording && (
        <div className="w-full bg-[var(--surface)] p-4 rounded-2xl border border-[var(--border)] flex items-center gap-4">
          <audio src={audioUrl} controls className="w-full h-10" />
        </div>
      )}
    </div>
  );
}
