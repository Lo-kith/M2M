import { computeRms } from "@/lib/utils/audio-math";

export interface PitchDetectionOptions {
  minFrequency?: number;
  maxFrequency?: number;
  threshold?: number; // YIN CMNDF threshold (typical: 0.10 - 0.20)
  silenceThreshold?: number; // Minimum RMS level
}

export interface PitchDetectionResult {
  frequency: number | null;
  confidence: number; // 0..1
  rms: number;
  isSilent: boolean;
}

const DEFAULT_MIN_FREQ = 65; // ~C2
const DEFAULT_MAX_FREQ = 2100; // ~C7 (covers whistling)
const DEFAULT_THRESHOLD = 0.15;
const DEFAULT_SILENCE_THRESHOLD = 0.01;

/**
 * YIN fundamental frequency estimation (de Cheveigné & Kawahara, 2002):
 * 1. Difference function d(tau)
 * 2. Cumulative mean normalized difference function (CMNDF) d'(tau)
 * 3. Absolute threshold search for the first dip below threshold
 * 4. Parabolic interpolation around the local minimum for sub-sample accuracy
 */
export function detectPitchYin(
  frame: Float32Array,
  sampleRate: number,
  options: PitchDetectionOptions = {}
): PitchDetectionResult {
  const minFreq = options.minFrequency ?? DEFAULT_MIN_FREQ;
  const maxFreq = options.maxFrequency ?? DEFAULT_MAX_FREQ;
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const silenceThreshold = options.silenceThreshold ?? DEFAULT_SILENCE_THRESHOLD;

  const rms = computeRms(frame);
  if (rms < silenceThreshold || frame.length < 32 || sampleRate <= 0) {
    return {
      frequency: null,
      confidence: 0,
      rms,
      isSilent: true,
    };
  }

  const maxLag = Math.min(
    Math.floor(frame.length / 2),
    Math.ceil(sampleRate / minFreq)
  );
  const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));

  if (maxLag <= minLag + 1) {
    return { frequency: null, confidence: 0, rms, isSilent: false };
  }

  const yinLength = maxLag + 1;
  const difference = new Float32Array(yinLength);
  const cmndf = new Float32Array(yinLength);

  // Step 1: Squared difference function d(tau)
  const windowSize = frame.length - maxLag;
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < windowSize; i++) {
      const delta = frame[i] - frame[i + tau];
      sum += delta * delta;
    }
    difference[tau] = sum;
  }

  // Step 2: Cumulative mean normalized difference function d'(tau)
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    runningSum += difference[tau];
    cmndf[tau] = runningSum > 0 ? (difference[tau] * tau) / runningSum : 1;
  }

  // Step 3: Absolute threshold search within [minLag, maxLag]
  let tauEstimate = -1;
  for (let tau = minLag; tau < maxLag; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 < maxLag && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  // Fallback: pick global minimum if no lag crossed strict threshold, with lower confidence
  if (tauEstimate === -1) {
    let minVal = Infinity;
    let minIdx = -1;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        minIdx = tau;
      }
    }
    if (minIdx === -1 || minVal > 0.45) {
      return {
        frequency: null,
        confidence: Math.max(0, 1 - (Number.isFinite(minVal) ? minVal : 1)),
        rms,
        isSilent: false,
      };
    }
    tauEstimate = minIdx;
  }

  // Step 4: Parabolic interpolation for sub-sample lag refinement
  let betterTau = tauEstimate;
  if (tauEstimate > 0 && tauEstimate < maxLag) {
    const s0 = cmndf[tauEstimate - 1];
    const s1 = cmndf[tauEstimate];
    const s2 = cmndf[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-12) {
      const shift = (s2 - s0) / denom;
      if (Math.abs(shift) < 1) {
        betterTau = tauEstimate + shift;
      }
    }
  }

  const frequency = sampleRate / betterTau;
  const confidence = Math.min(1, Math.max(0, 1 - cmndf[tauEstimate]));

  if (frequency < minFreq || frequency > maxFreq || !Number.isFinite(frequency)) {
    return { frequency: null, confidence: 0, rms, isSilent: false };
  }

  return {
    frequency,
    confidence,
    rms,
    isSilent: false,
  };
}
