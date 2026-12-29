import type { PitchAlgorithm, PitchFrame } from "@/types/music";
import { detectPitchYin } from "@/lib/detection/yin";
import { detectPitchAutocorrelation } from "@/lib/detection/autocorrelation";
import { frequencyToNote } from "@/lib/music/frequency-to-note";

export interface PitchTrackingOptions {
  algorithm?: PitchAlgorithm;
  frameSize?: number;
  hopSize?: number;
  minFrequency?: number;
  maxFrequency?: number;
  silenceThreshold?: number;
  confidenceThreshold?: number;
  medianWindowSize?: number;
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Smooths raw pitch frames with a rolling median filter over voiced neighboring frames
 * to suppress single-frame octave errors and brief vocal jitter without smearing attacks.
 */
export function smoothPitchFrames(
  frames: PitchFrame[],
  windowSize = 5
): PitchFrame[] {
  const half = Math.max(1, Math.floor(windowSize / 2));
  return frames.map((frame, idx) => {
    if (frame.isSilent || frame.frequency === null) {
      return frame;
    }

    const neighborFreqs: number[] = [];
    for (
      let i = Math.max(0, idx - half);
      i <= Math.min(frames.length - 1, idx + half);
      i++
    ) {
      const candidate = frames[i];
      if (!candidate.isSilent && candidate.frequency !== null) {
        neighborFreqs.push(candidate.frequency);
      }
    }

    if (neighborFreqs.length < 3) {
      return frame;
    }

    const smoothedFreq = medianOf(neighborFreqs);
    const note = frequencyToNote(smoothedFreq);
    if (!note) return frame;

    return {
      ...frame,
      frequency: smoothedFreq,
      midiFloat: note.midiFloat,
      midiNote: note.midiNote,
      cents: note.cents,
    };
  });
}

/**
 * Runs windowed pitch tracking across a mono PCM signal.
 */
export function trackPitch(
  samples: Float32Array,
  sampleRate: number,
  options: PitchTrackingOptions = {}
): PitchFrame[] {
  const algorithm = options.algorithm ?? "yin";
  const frameSize = options.frameSize ?? 2048;
  const hopSize = options.hopSize ?? 512;
  const silenceThreshold = options.silenceThreshold ?? 0.01;
  const confidenceThreshold = options.confidenceThreshold ?? 0.6;
  const medianWindowSize = options.medianWindowSize ?? 5;

  const detector =
    algorithm === "autocorrelation" ? detectPitchAutocorrelation : detectPitchYin;

  const rawFrames: PitchFrame[] = [];
  if (samples.length < frameSize || sampleRate <= 0) {
    return rawFrames;
  }

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    const frameSlice = samples.subarray(start, start + frameSize);
    const time = (start + frameSize * 0.5) / sampleRate;

    const result = detector(frameSlice, sampleRate, {
      minFrequency: options.minFrequency,
      maxFrequency: options.maxFrequency,
      silenceThreshold,
    });

    const isReliable =
      !result.isSilent &&
      result.frequency !== null &&
      result.confidence >= confidenceThreshold;

    const noteInfo =
      isReliable && result.frequency !== null
        ? frequencyToNote(result.frequency)
        : null;

    rawFrames.push({
      time,
      frequency: noteInfo ? result.frequency : null,
      midiFloat: noteInfo ? noteInfo.midiFloat : null,
      midiNote: noteInfo ? noteInfo.midiNote : null,
      cents: noteInfo ? noteInfo.cents : null,
      confidence: result.confidence,
      rms: result.rms,
      isSilent: result.isSilent,
    });
  }

  return smoothPitchFrames(rawFrames, medianWindowSize);
}
