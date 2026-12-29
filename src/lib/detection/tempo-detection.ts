import type { TempoEstimate } from "@/types/music";

const MIN_BPM = 60;
const MAX_BPM = 190;
const DEFAULT_BPM = 120;

/**
 * Estimates musical tempo (BPM) from a sorted list of onset or note start times
 * using an inter-onset interval (IOI) histogram folded into the [60, 190] BPM octave.
 */
export function estimateTempoFromTimestamps(
  timestamps: number[]
): TempoEstimate {
  if (timestamps.length < 3) {
    return {
      bpm: DEFAULT_BPM,
      confidence: 0,
      beatIntervalSeconds: 60 / DEFAULT_BPM,
    };
  }

  const sorted = [...timestamps].sort((a, b) => a - b);
  const bpmBins = new Float32Array(MAX_BPM - MIN_BPM + 1);
  let pairCount = 0;

  // Compare nearby onsets (up to 4 ahead) so syncopations reinforce the true pulse
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < Math.min(sorted.length, i + 5); j++) {
      const interval = sorted[j] - sorted[i];
      if (interval < 0.12 || interval > 2.5) continue;

      let candidateBpm = 60 / interval;
      while (candidateBpm < MIN_BPM) candidateBpm *= 2;
      while (candidateBpm > MAX_BPM) candidateBpm /= 2;

      const rounded = Math.round(candidateBpm);
      const bin = rounded - MIN_BPM;
      if (bin < 0 || bin >= bpmBins.length) continue;

      const weight = j === i + 1 ? 1.0 : 0.45;
      bpmBins[bin] += weight;
      // Smooth slight human timing drift into neighboring bins
      if (bin > 0) bpmBins[bin - 1] += weight * 0.4;
      if (bin < bpmBins.length - 1) bpmBins[bin + 1] += weight * 0.4;
      pairCount += weight;
    }
  }

  if (pairCount <= 0) {
    return {
      bpm: DEFAULT_BPM,
      confidence: 0,
      beatIntervalSeconds: 60 / DEFAULT_BPM,
    };
  }

  let bestBin = 0;
  let bestScore = -1;
  for (let i = 0; i < bpmBins.length; i++) {
    if (bpmBins[i] > bestScore) {
      bestScore = bpmBins[i];
      bestBin = i;
    }
  }

  const bpm = MIN_BPM + bestBin;
  const confidence = Math.min(1, Math.max(0, bestScore / Math.max(1, pairCount * 0.75)));

  return {
    bpm,
    confidence,
    beatIntervalSeconds: 60 / bpm,
  };
}
