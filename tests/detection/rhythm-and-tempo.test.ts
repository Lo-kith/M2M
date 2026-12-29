import { describe, expect, it } from "vitest";
import { detectOnsets } from "@/lib/detection/onset-detection";
import { estimateTempoFromTimestamps } from "@/lib/detection/tempo-detection";
import { classifyPercussionHit } from "@/lib/detection/sound-classification";
import { analyzePercussion } from "@/lib/detection/rhythm-detection";

const SAMPLE_RATE = 44100;

function renderKick(length: number): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 55 + 95 * Math.exp(-t * 35);
    const env = Math.exp(-t * 16);
    out[i] = env * Math.sin(2 * Math.PI * freq * t);
  }
  return out;
}

function renderHiHat(length: number): Float32Array {
  const out = new Float32Array(length);
  // Deterministic alternating high-frequency burst
  let prev = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 45);
    const raw = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1;
    const hp = raw - prev; // simple 1st-order high-pass emphasis
    prev = raw;
    out[i] = env * hp * 0.7;
  }
  return out;
}

describe("onset detection, percussion classification, and tempo estimation", () => {
  it("estimates 120 BPM accurately from 0.5s beat timestamps", () => {
    const beats = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0];
    const est = estimateTempoFromTimestamps(beats);
    expect(Math.abs(est.bpm - 120)).toBeLessThanOrEqual(2);
    expect(est.confidence).toBeGreaterThan(0.5);
  });

  it("estimates 90 BPM accurately from 0.667s beat timestamps", () => {
    const step = 60 / 90;
    const beats = [0, step, step * 2, step * 3, step * 4, step * 5];
    const est = estimateTempoFromTimestamps(beats);
    expect(Math.abs(est.bpm - 90)).toBeLessThanOrEqual(2);
  });

  it("classifies low-frequency punch as kick-like and bright burst as hihat-like", () => {
    const kick = classifyPercussionHit(renderKick(2048), SAMPLE_RATE);
    const hat = classifyPercussionHit(renderHiHat(2048), SAMPLE_RATE);
    expect(kick.category).toBe("kick");
    expect(hat.category).toBe("hihat");
  });

  it("detects rhythmic onsets and estimates tempo end-to-end", () => {
    const totalSamples = SAMPLE_RATE * 3;
    const track = new Float32Array(totalSamples);
    const hit = renderKick(4000);
    const positions = [0.2, 0.7, 1.2, 1.7, 2.2]; // 120 BPM
    for (const pos of positions) {
      const idx = Math.floor(pos * SAMPLE_RATE);
      track.set(hit, idx);
    }

    const onsets = detectOnsets(track, SAMPLE_RATE);
    expect(onsets.length).toBeGreaterThanOrEqual(4);

    const analysis = analyzePercussion(track, SAMPLE_RATE);
    expect(analysis.events.length).toBeGreaterThanOrEqual(4);
    expect(Math.abs(analysis.tempo.bpm - 120)).toBeLessThanOrEqual(5);
  });
});
