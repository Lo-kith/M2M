import { computeRms } from "@/lib/utils/audio-math";
import type {
  PitchDetectionOptions,
  PitchDetectionResult,
} from "@/lib/detection/yin";

const DEFAULT_MIN_FREQ = 65;
const DEFAULT_MAX_FREQ = 2100;
const DEFAULT_SILENCE_THRESHOLD = 0.01;

/**
 * Normalized autocorrelation pitch estimator (alternative to YIN).
 * Computes r(tau) / r(0), skips the initial zero-lag lobe, and finds the strongest peak
 * within the configured vocal/whistle frequency range.
 */
export function detectPitchAutocorrelation(
  frame: Float32Array,
  sampleRate: number,
  options: PitchDetectionOptions = {}
): PitchDetectionResult {
  const minFreq = options.minFrequency ?? DEFAULT_MIN_FREQ;
  const maxFreq = options.maxFrequency ?? DEFAULT_MAX_FREQ;
  const silenceThreshold = options.silenceThreshold ?? DEFAULT_SILENCE_THRESHOLD;

  const rms = computeRms(frame);
  if (rms < silenceThreshold || frame.length < 32 || sampleRate <= 0) {
    return { frequency: null, confidence: 0, rms, isSilent: true };
  }

  const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxLag = Math.min(
    frame.length - 2,
    Math.ceil(sampleRate / minFreq)
  );

  if (maxLag <= minLag + 1) {
    return { frequency: null, confidence: 0, rms, isSilent: false };
  }

  // Zero-mean the frame to suppress DC offset
  let mean = 0;
  for (let i = 0; i < frame.length; i++) {
    mean += frame[i];
  }
  mean /= frame.length;

  const centered = new Float32Array(frame.length);
  let energy = 0;
  for (let i = 0; i < frame.length; i++) {
    const val = frame[i] - mean;
    centered[i] = val;
    energy += val * val;
  }

  if (energy <= 1e-10) {
    return { frequency: null, confidence: 0, rms, isSilent: true };
  }

  const corr = new Float32Array(maxLag + 1);
  for (let tau = minLag; tau <= maxLag; tau++) {
    let sum = 0;
    const limit = frame.length - tau;
    for (let i = 0; i < limit; i++) {
      sum += centered[i] * centered[i + tau];
    }
    corr[tau] = sum / energy;
  }

  // Find first positive slope after minLag to avoid selecting the initial descent
  let bestLag = -1;
  let bestCorr = -Infinity;
  for (let tau = minLag + 1; tau < maxLag; tau++) {
    if (
      corr[tau] > corr[tau - 1] &&
      corr[tau] >= corr[tau + 1] &&
      corr[tau] > bestCorr
    ) {
      bestCorr = corr[tau];
      bestLag = tau;
    }
  }

  if (bestLag === -1 || bestCorr < 0.45) {
    return {
      frequency: null,
      confidence: Math.max(0, Number.isFinite(bestCorr) ? bestCorr : 0),
      rms,
      isSilent: false,
    };
  }

  // Parabolic interpolation
  let refinedLag = bestLag;
  const s0 = corr[bestLag - 1];
  const s1 = corr[bestLag];
  const s2 = corr[bestLag + 1];
  const denom = 2 * (2 * s1 - s2 - s0);
  if (Math.abs(denom) > 1e-12) {
    const shift = (s2 - s0) / denom;
    if (Math.abs(shift) < 1) {
      refinedLag = bestLag + shift;
    }
  }

  const frequency = sampleRate / refinedLag;
  if (frequency < minFreq || frequency > maxFreq || !Number.isFinite(frequency)) {
    return { frequency: null, confidence: 0, rms, isSilent: false };
  }

  return {
    frequency,
    confidence: Math.min(1, Math.max(0, bestCorr)),
    rms,
    isSilent: false,
  };
}
