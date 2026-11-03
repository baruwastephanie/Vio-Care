import {
  noteFromPitch,
  centsOffFromPitch,
  frequencyFromNoteNumber,
  detectPitchYIN,
  INSTRUMENTS,
  TUNING_TOLERANCE_CENTS,
  getClosestString,
} from "../src/lib/pitch";

console.log("==================================================");
console.log("   VIOCARE COMPREHENSIVE TUNER VERIFICATION TESTS  ");
console.log("==================================================");

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, testName: string, detail = "") {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`✓ [PASS] ${testName}`);
  } else {
    console.error(`✗ [FAIL] ${testName}${detail ? ` — ${detail}` : ""}`);
  }
}

// 1. MATHEMATICAL NOTE CONVERSION & REFERENCE FREQUENCIES
console.log("\n--- TEST 1: Musical Note Conversion & Orchestra Standards ---");
const standardCases = [
  { freq: 196.00, expectedMidi: 55, expectedNote: "G3", expectedTarget: 196.00 },
  { freq: 293.66, expectedMidi: 62, expectedNote: "D4", expectedTarget: 293.66 },
  { freq: 440.00, expectedMidi: 69, expectedNote: "A4", expectedTarget: 440.00 },
  { freq: 659.26, expectedMidi: 76, expectedNote: "E5", expectedTarget: 659.26 },
];

for (const sc of standardCases) {
  const result = noteFromPitch(sc.freq);
  assert(result !== null, `Note parsed for ${sc.freq} Hz`);
  if (result) {
    assert(result.midi === sc.expectedMidi, `MIDI note number ${result.midi} === ${sc.expectedMidi} (${sc.expectedNote})`);
    assert(result.fullName === sc.expectedNote, `Note name ${result.fullName} === ${sc.expectedNote}`);
    assert(Math.abs(result.cents) <= 0.05, `Deviation near 0¢ (${result.cents.toFixed(2)}¢)`);
    assert(Math.abs(result.targetFreq - sc.expectedTarget) < 0.1, `Target frequency ${result.targetFreq.toFixed(2)} Hz`);
  }
}

// 2. DETUNED A4 CASES & CENTS CALCULATION
console.log("\n--- TEST 2: Cents Deviation for Detuned Frequencies ---");
const detunedCases = [
  { f: 430.0, expectedCents: -39.86, name: "430 Hz (Flat)" },
  { f: 435.0, expectedCents: -19.74, name: "435 Hz (Flat)" },
  { f: 440.0, expectedCents: 0.00,   name: "440 Hz (In Tune)" },
  { f: 445.0, expectedCents: +19.55, name: "445 Hz (Sharp)" },
  { f: 450.0, expectedCents: +38.91, name: "450 Hz (Sharp)" },
];

for (const dc of detunedCases) {
  const cents = centsOffFromPitch(dc.f, 440.0);
  const diff = Math.abs(cents - dc.expectedCents);
  assert(diff < 0.1, `${dc.name}: calculated ${cents.toFixed(2)}¢, expected ${dc.expectedCents.toFixed(2)}¢`);
  if (dc.f < 440) {
    assert(cents < 0, `${dc.name} is negative cents`);
  } else if (dc.f > 440) {
    assert(cents > 0, `${dc.name} is positive cents`);
  } else {
    assert(cents === 0, `${dc.name} is zero cents`);
  }
}

// 3. TOLERANCE CLASSIFICATION
console.log("\n--- TEST 3: Tuning Status Classification ---");
function getStatus(cents: number) {
  if (Math.abs(cents) <= TUNING_TOLERANCE_CENTS) return "in-tune";
  return cents < -TUNING_TOLERANCE_CENTS ? "flat" : "sharp";
}

assert(getStatus(-6) === "flat", "At -6¢ status is flat");
assert(getStatus(-5) === "in-tune", "At -5¢ status is in-tune");
assert(getStatus(0) === "in-tune", "At 0¢ status is in-tune");
assert(getStatus(5) === "in-tune", "At +5¢ status is in-tune");
assert(getStatus(6) === "sharp", "At +6¢ status is sharp");

// 4. INVALID & EDGE CASE REJECTION
console.log("\n--- TEST 4: Invalid & Extreme Values Rejection ---");
assert(noteFromPitch(0) === null, "Zero Hz rejected");
assert(noteFromPitch(-100) === null, "Negative Hz rejected");
assert(noteFromPitch(NaN) === null, "NaN Hz rejected");
assert(noteFromPitch(Infinity) === null, "Infinity Hz rejected");

// 5. YIN PITCH DETECTION ON SYNTHETIC HARMONIC SIGNALS
console.log("\n--- TEST 5: YIN Fundamental Extraction & Harmonic Resistance ---");
const sampleRate = 48000;
const bufferSize = 2048;

function makeWave(freq: number, harmonics: number[], noise = 0.03): Float32Array {
  const buf = new Float32Array(bufferSize);
  for (let i = 0; i < bufferSize; i++) {
    const t = i / sampleRate;
    let s = 0;
    for (let h = 0; h < harmonics.length; h++) {
      s += harmonics[h] * Math.sin(2 * Math.PI * freq * (h + 1) * t);
    }
    s += (Math.random() * 2 - 1) * noise;
    buf[i] = s * 0.2;
  }
  return buf;
}

// Open G3 (196 Hz) with 2nd harmonic (392 Hz) twice as loud as fundamental
const g3Buffer = makeWave(196.00, [0.7, 1.4, 0.6, 0.3]);
const g3Result = detectPitchYIN(g3Buffer, sampleRate);
assert(g3Result !== null, "G3 detected");
if (g3Result) {
  assert(Math.abs(g3Result.frequency - 196.00) < 1.0, `G3 fundamental estimated at ${g3Result.frequency.toFixed(2)} Hz (not 2nd harmonic 392 Hz)`);
  assert(g3Result.confidence >= 0.8, `G3 confidence is high (${(g3Result.confidence * 100).toFixed(0)}%)`);
}

// Open D4 (293.66 Hz)
const d4Buffer = makeWave(293.66, [0.8, 1.2, 0.5]);
const d4Result = detectPitchYIN(d4Buffer, sampleRate);
assert(d4Result !== null, "D4 detected");
if (d4Result) {
  assert(Math.abs(d4Result.frequency - 293.66) < 1.0, `D4 fundamental estimated at ${d4Result.frequency.toFixed(2)} Hz`);
}

// Open A4 (440.00 Hz)
const a4Buffer = makeWave(440.00, [1.0, 0.8, 0.3]);
const a4Result = detectPitchYIN(a4Buffer, sampleRate);
assert(a4Result !== null, "A4 detected");
if (a4Result) {
  assert(Math.abs(a4Result.frequency - 440.00) < 1.0, `A4 fundamental estimated at ${a4Result.frequency.toFixed(2)} Hz`);
}

// Open E5 (659.26 Hz)
const e5Buffer = makeWave(659.26, [1.0, 0.4, 0.2]);
const e5Result = detectPitchYIN(e5Buffer, sampleRate);
assert(e5Result !== null, "E5 detected");
if (e5Result) {
  assert(Math.abs(e5Result.frequency - 659.26) < 1.0, `E5 fundamental estimated at ${e5Result.frequency.toFixed(2)} Hz`);
}

// Silence & Noise rejection
const silenceBuf = new Float32Array(bufferSize);
assert(detectPitchYIN(silenceBuf, sampleRate) === null, "Pure silence rejected");

const noiseBuf = new Float32Array(bufferSize);
for (let i = 0; i < bufferSize; i++) noiseBuf[i] = (Math.random() * 2 - 1) * 0.25;
assert(detectPitchYIN(noiseBuf, sampleRate) === null, "Loud random white noise rejected");

// 6. INSTRUMENT DEFINITIONS VALIDATION
console.log("\n--- TEST 6: Instrument String Frequencies ---");
for (const [inst, strings] of Object.entries(INSTRUMENTS)) {
  for (const str of strings) {
    const expectedTarget = frequencyFromNoteNumber(str.midi);
    const diff = Math.abs(str.freq - expectedTarget);
    assert(diff < 0.1, `${inst} ${str.name} is standard (${str.freq} Hz vs MIDI ${expectedTarget.toFixed(2)} Hz)`);
  }
}

console.log("\n==================================================");
console.log(`TEST SUMMARY: ${passedTests}/${totalTests} tests passed`);
console.log("==================================================");

if (passedTests !== totalTests) {
  process.exit(1);
}
