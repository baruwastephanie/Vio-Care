// Pitch detection using autocorrelation
export function autoCorrelate(buf: Float32Array, sampleRate: number): number {
  // Implements the McLeod Pitch Method or a simple autocorrelation
  let SIZE = buf.length;
  let rms = 0;

  for (let i = 0; i < SIZE; i++) {
    const val = buf[i];
    rms += val * val;
  }
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.01)
    // not enough signal
    return -1;

  let r1 = 0,
    r2 = SIZE - 1,
    thres = 0.2;
  for (let i = 0; i < SIZE / 2; i++)
    if (Math.abs(buf[i]) < thres) {
      r1 = i;
      break;
    }
  for (let i = 1; i < SIZE / 2; i++)
    if (Math.abs(buf[SIZE - i]) < thres) {
      r2 = SIZE - i;
      break;
    }

  buf = buf.slice(r1, r2);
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

  return sampleRate / T0;
}

export const noteStrings = [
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
];

export function noteFromPitch(frequency: number): number {
  const noteNum = 12 * (Math.log(frequency / 440) / Math.log(2));
  return Math.round(noteNum) + 69;
}

export function frequencyFromNoteNumber(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

export function centsOffFromPitch(frequency: number, note: number): number {
  return Math.floor(
    (1200 * Math.log(frequency / frequencyFromNoteNumber(note))) / Math.log(2),
  );
}

export const INSTRUMENTS = {
  Violin: [
    { name: "G3", freq: 195.55 },
    { name: "D4", freq: 293.33 },
    { name: "A4", freq: 440.0 },
    { name: "E5", freq: 660.0 },
  ],
  Viola: [
    { name: "C3", freq: 130.37 },
    { name: "G3", freq: 195.55 },
    { name: "D4", freq: 293.33 },
    { name: "A4", freq: 440.0 },
  ],
  Cello: [
    { name: "C2", freq: 65.19 },
    { name: "G2", freq: 97.78 },
    { name: "D3", freq: 146.67 },
    { name: "A3", freq: 220.0 },
  ],
  DoubleBass: [
    { name: "E1", freq: 41.2 },
    { name: "A1", freq: 55.0 },
    { name: "D2", freq: 73.42 },
    { name: "G2", freq: 98.0 },
  ],
  Guitar: [
    { name: "E2", freq: 82.41 },
    { name: "A2", freq: 110.0 },
    { name: "D3", freq: 146.83 },
    { name: "G3", freq: 196.0 },
    { name: "B3", freq: 246.94 },
    { name: "E4", freq: 329.63 },
  ],
};

export function getClosestString(
  frequency: number,
  instrumentStrings: { name: string; freq: number }[],
) {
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
