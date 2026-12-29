import { describe, expect, it } from "vitest";
import { detectPitchYin } from "@/lib/detection/yin";
import { detectPitchAutocorrelation } from "@/lib/detection/autocorrelation";
import { trackPitch } from "@/lib/detection/pitch-tracker";

const SAMPLE_RATE = 44100;

function generateSine(freq: number, length: number, amplitude = 0.5): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    buf[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE);
  }
  return buf;
}

function generateHarmonicTone(freq: number, length: number): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    buf[i] =
      0.45 * Math.sin(2 * Math.PI * freq * t) +
      0.22 * Math.sin(2 * Math.PI * freq * 2 * t) +
      0.1 * Math.sin(2 * Math.PI * freq * 3 * t);
  }
  return buf;
}

describe("YIN and Autocorrelation pitch detection", () => {
  const targetFrequencies = [110, 196, 261.63, 329.63, 440, 880, 1318.51];

  it("detects pure sine waves accurately with YIN", () => {
    for (const freq of targetFrequencies) {
      const frame = generateSine(freq, 2048);
      const result = detectPitchYin(frame, SAMPLE_RATE);
      expect(result.isSilent).toBe(false);
      expect(result.frequency).not.toBeNull();
      expect(result.confidence).toBeGreaterThan(0.9);
      const errorHz = Math.abs((result.frequency ?? 0) - freq);
      expect(errorHz / freq).toBeLessThan(0.015);
    }
  });

  it("detects harmonic vocal-like tone accurately with YIN", () => {
    const frame = generateHarmonicTone(220, 2048);
    const result = detectPitchYin(frame, SAMPLE_RATE);
    expect(result.frequency).not.toBeNull();
    expect(Math.abs((result.frequency ?? 0) - 220)).toBeLessThan(3);
    expect(result.confidence).toBeGreaterThan(0.85);
  });

  it("detects sine waves accurately with normalized autocorrelation", () => {
    for (const freq of [220, 440, 660]) {
      const frame = generateSine(freq, 2048);
      const result = detectPitchAutocorrelation(frame, SAMPLE_RATE);
      expect(result.frequency).not.toBeNull();
      expect(Math.abs((result.frequency ?? 0) - freq) / freq).toBeLessThan(0.02);
    }
  });

  it("marks silence frames as silent without hallucinating pitch", () => {
    const silence = new Float32Array(2048);
    const yin = detectPitchYin(silence, SAMPLE_RATE);
    const ac = detectPitchAutocorrelation(silence, SAMPLE_RATE);
    expect(yin.isSilent).toBe(true);
    expect(yin.frequency).toBeNull();
    expect(ac.isSilent).toBe(true);
    expect(ac.frequency).toBeNull();
  });

  it("tracks multi-note sequence across time", () => {
    const segLen = Math.floor(SAMPLE_RATE * 0.4);
    const c4 = generateSine(261.63, segLen);
    const e4 = generateSine(329.63, segLen);
    const g4 = generateSine(392.0, segLen);
    const combined = new Float32Array(segLen * 3);
    combined.set(c4, 0);
    combined.set(e4, segLen);
    combined.set(g4, segLen * 2);

    const frames = trackPitch(combined, SAMPLE_RATE, { algorithm: "yin" });
    const detectedMidis = new Set(
      frames.filter((f) => f.midiNote !== null).map((f) => f.midiNote)
    );
    expect(detectedMidis.has(60)).toBe(true); // C4
    expect(detectedMidis.has(64)).toBe(true); // E4
    expect(detectedMidis.has(67)).toBe(true); // G4
  });
});
