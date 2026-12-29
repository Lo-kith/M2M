import { computeRms } from "@/lib/utils/audio-math";
import {
  computeMagnitudeSpectrum,
  computeSpectralFlux,
} from "@/lib/detection/fft";

export interface OnsetDetectionOptions {
  frameSize?: number;
  hopSize?: number;
  minInterOnsetSeconds?: number;
  sensitivity?: number; // 0.5 (strict) .. 2.0 (sensitive), default 1.0
  silenceThreshold?: number;
}

export interface DetectedOnset {
  time: number;
  sampleIndex: number;
  strength: number; // normalized 0..1
  energy: number;
}

/**
 * Combined spectral-flux and short-time energy onset detector with adaptive local thresholding
 * and refractory period gating to avoid double-triggering on sustained vocal hits.
 */
export function detectOnsets(
  samples: Float32Array,
  sampleRate: number,
  options: OnsetDetectionOptions = {}
): DetectedOnset[] {
  const frameSize = options.frameSize ?? 1024;
  const hopSize = options.hopSize ?? 256;
  const minInterOnsetSeconds = options.minInterOnsetSeconds ?? 0.085;
  const sensitivity = Math.min(2.0, Math.max(0.5, options.sensitivity ?? 1.0));
  const silenceThreshold = options.silenceThreshold ?? 0.015;

  if (samples.length < frameSize || sampleRate <= 0) {
    return [];
  }

  const novelty: number[] = [];
  const energies: number[] = [];
  const frameStarts: number[] = [];
  let prevMag: Float32Array | null = null;
  let prevRms = 0;

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    const frame = samples.subarray(start, start + frameSize);
    const rms = computeRms(frame);
    const mag = computeMagnitudeSpectrum(frame, true);

    const flux = prevMag ? computeSpectralFlux(prevMag, mag) : 0;
    const energyDiff = Math.max(0, rms - prevRms);

    // Blend spectral novelty with positive amplitude rise for crisp mouth transients
    const score = flux * 0.7 + energyDiff * 18 * 0.3;

    novelty.push(score);
    energies.push(rms);
    frameStarts.push(start);

    prevMag = mag;
    prevRms = rms;
  }

  if (novelty.length < 3) return [];

  // Normalize novelty curve
  let maxNovelty = 0;
  for (let i = 0; i < novelty.length; i++) {
    if (novelty[i] > maxNovelty) maxNovelty = novelty[i];
  }
  if (maxNovelty <= 1e-8) return [];

  const adaptiveRadius = 6;
  const thresholdMultiplier = 1.65 / sensitivity;
  const minFloor = 0.14 / sensitivity;
  const minGapFrames = Math.ceil((minInterOnsetSeconds * sampleRate) / hopSize);

  const onsets: DetectedOnset[] = [];
  let lastOnsetFrame = -minGapFrames;

  for (let i = 1; i < novelty.length - 1; i++) {
    const current = novelty[i] / maxNovelty;
    const prev = novelty[i - 1] / maxNovelty;
    const next = novelty[i + 1] / maxNovelty;

    // Must be a local peak above silence gate
    if (current < prev || current <= next) continue;
    if (energies[i] < silenceThreshold) continue;
    if (i - lastOnsetFrame < minGapFrames) continue;

    // Local mean threshold
    const winStart = Math.max(0, i - adaptiveRadius);
    const winEnd = Math.min(novelty.length - 1, i + adaptiveRadius);
    let localSum = 0;
    for (let j = winStart; j <= winEnd; j++) {
      localSum += novelty[j] / maxNovelty;
    }
    const localMean = localSum / (winEnd - winStart + 1);
    const threshold = Math.max(minFloor, localMean * thresholdMultiplier);

    if (current >= threshold) {
      onsets.push({
        time: frameStarts[i] / sampleRate,
        sampleIndex: frameStarts[i],
        strength: Math.min(1, current),
        energy: energies[i],
      });
      lastOnsetFrame = i;
    }
  }

  return onsets;
}
