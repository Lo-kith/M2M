import type { AnalysisMode, MusicEvent, PercussionEvent, WavBitDepth } from "@/types";
import { encodeAudioBufferToWav } from "@/lib/audio/audio-export";
import {
  scheduleMelodySequence,
  schedulePercussionSequence,
} from "@/lib/instruments/instrument-player";

export async function renderConvertedPerformanceToWav(options: {
  mode: AnalysisMode;
  instrumentId: string;
  melodyEvents: MusicEvent[];
  percussionEvents: PercussionEvent[];
  tempoRatio: number;
  transposeSemitones: number;
  volume: number;
  useReferenceDsp: boolean;
  sampleRate?: number;
  bitDepth?: WavBitDepth;
}): Promise<Blob> {
  const sampleRate = options.sampleRate ?? 44100;
  const tempoRatio = Math.max(0.25, Math.min(3, options.tempoRatio || 1));

  const lastEnd =
    options.mode === "melody"
      ? options.melodyEvents.reduce(
          (max, ev) => Math.max(max, (ev.startTime + ev.duration) / tempoRatio),
          0
        )
      : options.percussionEvents.reduce(
          (max, ev) => Math.max(max, ev.startTime / tempoRatio + 0.35),
          0
        );

  const totalDuration = Math.max(0.5, lastEnd + 0.4);
  const frameCount = Math.ceil(totalDuration * sampleRate);
  const offline = new OfflineAudioContext(1, frameCount, sampleRate);

  if (options.mode === "melody") {
    scheduleMelodySequence(offline, offline.destination, options.melodyEvents, {
      instrumentId: options.instrumentId,
      startOffset: 0.02,
      tempoRatio,
      transposeSemitones: options.transposeSemitones,
      volume: options.volume,
      useReferenceDsp: options.useReferenceDsp,
    });
  } else {
    schedulePercussionSequence(offline, offline.destination, options.percussionEvents, {
      instrumentId: options.instrumentId,
      startOffset: 0.02,
      tempoRatio,
      volume: options.volume,
      useReferenceDsp: options.useReferenceDsp,
    });
  }

  const renderedBuffer = await offline.startRendering();
  return encodeAudioBufferToWav(renderedBuffer, options.bitDepth ?? 16);
}
