/**
 * VioCare Pitch Detection Engine & Music Standards
 * Implements the YIN pitch-detection algorithm with parabolic interpolation
 * for high-precision fundamental frequency estimation of string instruments.
 */

export const NOTE_STRINGS = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export interface InstrumentString {
  name: string;
  freq: number;
  midi: number;
}

export interface NoteInfo {
  midi: number;
  noteName: string;
  octave: number;
  fullName: string;
  targetFreq: number;
  cents: number;
}

export interface PitchDetectionResult {
  frequency: number;
  confidence: number;
  rms: number;
}

export const TUNING_TOLERANCE_CENTS = 5; // ±5 cents is considered in-tune

export const INSTRUMENTS: Record<string, InstrumentString[]> = {
  Violin: [
    { name: "G3", freq: 196.00, midi: 55 },
    { name: "D4", freq: 293.66, midi: 62 },
    { name: "A4", freq: 440.00, midi: 69 },
    { name: "E5", freq: 659.26, midi: 76 },
  ],
  Viola: [
    { name: "C3", freq: 130.81, midi: 48 },
    { name: "G3", freq: 196.00, midi: 55 },
    { name: "D4", freq: 293.66, midi: 62 },
    { name: "A4", freq: 440.00, midi: 69 },
  ],
  Cello: [
    { name: "C2", freq: 65.41, midi: 36 },
    { name: "G2", freq: 98.00, midi: 43 },
    { name: "D3", freq: 146.83, midi: 50 },
    { name: "A3", freq: 220.00, midi: 57 },
  ],
  DoubleBass: [
    { name: "E1", freq: 41.20, midi: 28 },
    { name: "A1", freq: 55.00, midi: 33 },
    { name: "D2", freq: 73.42, midi: 38 },
    { name: "G2", freq: 98.00, midi: 43 },
  ],
  Guitar: [
    { name: "E2", freq: 82.41, midi: 40 },
    { name: "A2", freq: 110.00, midi: 45 },
    { name: "D3", freq: 146.83, midi: 50 },
    { name: "G3", freq: 196.00, midi: 55 },
    { name: "B3", freq: 246.94, midi: 59 },
    { name: "E4", freq: 329.63, midi: 64 },
  ],
};

/**
 * Converts a frequency in Hz to its nearest equal-tempered musical note.
 * Uses concert pitch A4 = 440 Hz standard.
 */
export function noteFromPitch(frequency: number, concertPitch = 440): NoteInfo | null {
  if (!isFinite(frequency) || frequency <= 0) return null;

  // Formula: m = round(69 + 12 * log2(f / concertPitch))
  const noteNum = 69 + 12 * Math.log2(frequency / concertPitch);
  const midi = Math.round(noteNum);
  const noteName = NOTE_STRINGS[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  const targetFreq = concertPitch * Math.pow(2, (midi - 69) / 12);
  const cents = 1200 * Math.log2(frequency / targetFreq);

  return {
    midi,
    noteName,
    octave,
    fullName: `${noteName}${octave}`,
    targetFreq,
    cents,
  };
}

/**
 * Calculates equal-tempered frequency for a given MIDI note number.
 */
export function frequencyFromNoteNumber(note: number, concertPitch = 440): number {
  return concertPitch * Math.pow(2, (note - 69) / 12);
}

/**
 * Calculates cents deviation between detected frequency and a target frequency.
 * Returns negative if flat, positive if sharp, 0 if perfect.
 */
export function centsOffFromPitch(frequency: number, targetFrequency: number): number {
  if (!isFinite(frequency) || frequency <= 0 || !isFinite(targetFrequency) || targetFrequency <= 0) {
    return 0;
  }
  return 1200 * Math.log2(frequency / targetFrequency);
}

/**
 * Finds the closest open string for an instrument based on detected frequency.
 */
export function getClosestString(
  frequency: number,
  instrumentStrings: InstrumentString[]
): InstrumentString {
  let closest = instrumentStrings[0];
  let minDiff = Math.abs(frequency - closest.freq);
  for (let i = 1; i < instrumentStrings.length; i++) {
    const diff = Math.abs(frequency - instrumentStrings[i].freq);
    if (diff < minDiff) {
      minDiff = diff;
      closest = instrumentStrings[i];
    }
  }
  return closest;
}

// Pre-allocated static buffers to avoid GC pauses during 60fps audio processing
let staticBufferCapacity = 0;
let staticDiffBuffer: Float32Array | null = null;
let staticDPrimeBuffer: Float32Array | null = null;

function ensureBuffers(capacity: number) {
  if (capacity > staticBufferCapacity) {
    staticBufferCapacity = capacity;
    staticDiffBuffer = new Float32Array(capacity);
    staticDPrimeBuffer = new Float32Array(capacity);
  }
}

/**
 * High-precision YIN pitch detection algorithm.
 * Specifically handles string harmonics (2nd & 3rd harmonic suppression),
 * rejecting non-musical noise and estimating fundamental frequency with parabolic interpolation.
 */
export function detectPitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  options: {
    minFreq?: number;
    maxFreq?: number;
    threshold?: number;
    minRms?: number;
  } = {}
): PitchDetectionResult | null {
  const minFreq = options.minFreq ?? 50;
  const maxFreq = options.maxFreq ?? 1800;
  const threshold = options.threshold ?? 0.15;
  const minRms = options.minRms ?? 0.015;

  const N = buffer.length;
  if (N < 256) return null;

  // 1. Compute RMS and DC offset
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < N; i++) {
    const val = buffer[i];
    sum += val;
    sumSq += val * val;
  }
  const mean = sum / N;
  const rms = Math.sqrt(sumSq / N);

  // Reject silence or extremely faint murmurs
  if (rms < minRms) {
    return null;
  }

  // Window size W = N / 2 for reliable difference calculation
  const W = Math.floor(N / 2);
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
  const tauMax = Math.min(W - 1, Math.floor(sampleRate / minFreq));

  if (tauMax <= tauMin) return null;

  ensureBuffers(W);
  const d = staticDiffBuffer!;
  const dPrime = staticDPrimeBuffer!;

  // 2. Difference function: d(tau) = sum_{j=0}^{W-1} (x[j] - x[j + tau])^2
  for (let tau = tauMin; tau <= tauMax; tau++) {
    let diffSum = 0;
    for (let j = 0; j < W; j++) {
      const delta = (buffer[j] - mean) - (buffer[j + tau] - mean);
      diffSum += delta * delta;
    }
    d[tau] = diffSum;
  }

  // 3. Cumulative mean normalized difference function (CMNDF)
  dPrime[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    runningSum += d[tau];
    if (tau < tauMin) {
      dPrime[tau] = 1;
    } else {
      dPrime[tau] = runningSum > 0 ? (d[tau] * tau) / runningSum : 1;
    }
  }

  // 4. Absolute thresholding to prevent octave errors
  let bestTau = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (dPrime[tau] < threshold) {
      // Find the local minimum in this valley
      while (tau + 1 <= tauMax && dPrime[tau + 1] < dPrime[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  // Fallback to global minimum if a valley is clean enough (for softer bowings)
  if (bestTau === -1) {
    let minVal = 1;
    let minTau = -1;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (dPrime[tau] < minVal) {
        minVal = dPrime[tau];
        minTau = tau;
      }
    }
    // Only accept if aperiodicity is low enough (< 0.28)
    if (minVal < 0.28) {
      bestTau = minTau;
    }
  }

  if (bestTau === -1) {
    return null; // Not a periodic musical sound
  }

  // 5. Parabolic interpolation for sub-sample frequency resolution
  let betterTau = bestTau;
  if (bestTau > tauMin && bestTau < tauMax) {
    const s0 = dPrime[bestTau - 1];
    const s1 = dPrime[bestTau];
    const s2 = dPrime[bestTau + 1];
    const denom = 2 * (2 * s1 - s0 - s2);
    if (Math.abs(denom) > 1e-6) {
      const delta = (s2 - s0) / denom;
      if (Math.abs(delta) < 1) {
        betterTau = bestTau + delta;
      }
    }
  }

  const frequency = sampleRate / betterTau;
  if (!isFinite(frequency) || frequency < minFreq || frequency > maxFreq) {
    return null;
  }

  const confidence = Math.max(0, Math.min(1, 1 - dPrime[bestTau]));

  return {
    frequency,
    confidence,
    rms,
  };
}
