import type { PercussionCategory } from "@/types/music";
import {
  computeMagnitudeSpectrum,
  computeZeroCrossingRate,
  extractSpectralFeatures,
} from "@/lib/detection/fft";

export interface PercussionClassificationResult {
  category: PercussionCategory;
  confidence: number;
  features: {
    centroidHz: number;
    lowEnergyRatio: number;
    midEnergyRatio: number;
    highEnergyRatio: number;
    zeroCrossingRate: number;
  };
}

/**
 * Heuristic DSP classifier for approximate mouth-percussion categories.
 * Uses FFT band energy ratios (low/mid/high), spectral centroid, spectral flatness,
 * and zero-crossing rate. These are approximate acoustic groupings, not ML models.
 */
export function classifyPercussionHit(
  hitFrame: Float32Array,
  sampleRate: number
): PercussionClassificationResult {
  const magnitudes = computeMagnitudeSpectrum(hitFrame, true);
  const spec = extractSpectralFeatures(magnitudes, sampleRate);
  const zcr = computeZeroCrossingRate(hitFrame);

  const features = {
    centroidHz: spec.centroidHz,
    lowEnergyRatio: spec.lowEnergyRatio,
    midEnergyRatio: spec.midEnergyRatio,
    highEnergyRatio: spec.highEnergyRatio,
    zeroCrossingRate: zcr,
  };

  // Hi-hat-like: crisp sibilant/noisy high frequencies ("ts", "t", "s")
  if (
    spec.highEnergyRatio >= 0.34 ||
    (spec.centroidHz >= 2800 && zcr >= 0.14)
  ) {
    const conf = Math.min(0.95, 0.5 + spec.highEnergyRatio * 0.65);
    return { category: "hihat", confidence: conf, features };
  }

  // Kick-like: punchy sub/low energy with low centroid ("b", "p", "boom")
  if (spec.lowEnergyRatio >= 0.52 && spec.centroidHz < 750) {
    const conf = Math.min(0.95, 0.5 + spec.lowEnergyRatio * 0.5);
    return { category: "kick", confidence: conf, features };
  }

  // Bass-like: low-mid dominant vocalized bass ("dum", "mmm", "hum bass")
  if (
    spec.lowEnergyRatio >= 0.32 &&
    spec.midEnergyRatio >= 0.2 &&
    spec.centroidHz < 1100
  ) {
    const conf = Math.min(0.9, 0.45 + spec.lowEnergyRatio * 0.55);
    return { category: "bass", confidence: conf, features };
  }

  // Snare-like: broadband mid/high transient ("k", "pf", "cha", "tsh")
  if (
    spec.midEnergyRatio >= 0.32 &&
    (spec.centroidHz >= 950 || spec.spectralFlatness >= 0.18)
  ) {
    const conf = Math.min(0.9, 0.45 + spec.midEnergyRatio * 0.45);
    return { category: "snare", confidence: conf, features };
  }

  return {
    category: "other",
    confidence: 0.45,
    features,
  };
}
