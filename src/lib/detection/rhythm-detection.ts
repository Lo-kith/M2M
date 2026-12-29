import type { PercussionAnalysisResult, PercussionEvent } from "@/types/music";
import { detectOnsets } from "@/lib/detection/onset-detection";
import { classifyPercussionHit } from "@/lib/detection/sound-classification";
import { estimateTempoFromTimestamps } from "@/lib/detection/tempo-detection";

export interface RhythmAnalysisOptions {
  sensitivity?: number;
  minInterOnsetSeconds?: number;
  silenceThreshold?: number;
}

/**
 * Full percussion analysis pipeline:
 * Onset detection -> per-hit spectral extraction & classification -> IOI tempo estimation.
 */
export function analyzePercussion(
  samples: Float32Array,
  sampleRate: number,
  options: RhythmAnalysisOptions = {}
): PercussionAnalysisResult {
  const duration = sampleRate > 0 ? samples.length / sampleRate : 0;
  const onsets = detectOnsets(samples, sampleRate, {
    sensitivity: options.sensitivity,
    minInterOnsetSeconds: options.minInterOnsetSeconds,
    silenceThreshold: options.silenceThreshold,
  });

  const hitWindowSamples = Math.min(2048, Math.max(512, Math.floor(sampleRate * 0.045)));
  const maxEnergy = onsets.reduce((max, o) => Math.max(max, o.energy), 0);

  const events: PercussionEvent[] = onsets.map((onset, index) => {
    const endIdx = Math.min(samples.length, onset.sampleIndex + hitWindowSamples);
    const hitSlice = samples.subarray(onset.sampleIndex, endIdx);

    const classified = classifyPercussionHit(hitSlice, sampleRate);
    const nextStart =
      index + 1 < onsets.length ? onsets[index + 1].time : duration;
    const hitDuration = Math.min(0.45, Math.max(0.06, nextStart - onset.time));
    const intensity =
      maxEnergy > 0
        ? Math.min(1, Math.max(0.2, onset.energy / maxEnergy))
        : 0.7;

    return {
      id: `perc-${index + 1}-${Math.round(onset.time * 1000)}`,
      category: classified.category,
      startTime: onset.time,
      duration: hitDuration,
      intensity,
      confidence: classified.confidence,
      features: classified.features,
    };
  });

  const tempo = estimateTempoFromTimestamps(events.map((e) => e.startTime));

  return {
    mode: "percussion",
    duration,
    sampleRate,
    events,
    tempo,
    analyzedAt: Date.now(),
  };
}
