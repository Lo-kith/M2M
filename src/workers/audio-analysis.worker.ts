import type {
  MelodyAnalysisResult,
  PercussionAnalysisResult,
  PitchAlgorithm,
} from "@/types/music";
import { trackPitch } from "@/lib/detection/pitch-tracker";
import { segmentPitchFramesToNotes } from "@/lib/music/note-segmentation";
import { estimateTempoFromTimestamps } from "@/lib/detection/tempo-detection";
import { analyzePercussion } from "@/lib/detection/rhythm-detection";

export type AnalysisWorkerRequest =
  | {
      id: string;
      type: "analyze-melody";
      samples: Float32Array;
      sampleRate: number;
      algorithm: PitchAlgorithm;
      confidenceThreshold: number;
      silenceThreshold: number;
      minNoteDuration: number;
    }
  | {
      id: string;
      type: "analyze-percussion";
      samples: Float32Array;
      sampleRate: number;
      sensitivity: number;
      silenceThreshold: number;
    };

export type AnalysisWorkerResponse =
  | { id: string; ok: true; result: MelodyAnalysisResult | PercussionAnalysisResult }
  | { id: string; ok: false; error: string };

self.onmessage = (event: MessageEvent<AnalysisWorkerRequest>) => {
  const req = event.data;
  try {
    if (req.type === "analyze-melody") {
      const frames = trackPitch(req.samples, req.sampleRate, {
        algorithm: req.algorithm,
        confidenceThreshold: req.confidenceThreshold,
        silenceThreshold: req.silenceThreshold,
      });
      const notes = segmentPitchFramesToNotes(frames, {
        minNoteDuration: req.minNoteDuration,
      });
      const tempo = estimateTempoFromTimestamps(notes.map((n) => n.startTime));
      const result: MelodyAnalysisResult = {
        mode: "melody",
        algorithm: req.algorithm,
        duration: req.sampleRate > 0 ? req.samples.length / req.sampleRate : 0,
        sampleRate: req.sampleRate,
        frames,
        notes,
        tempo,
        analyzedAt: Date.now(),
      };
      const response: AnalysisWorkerResponse = { id: req.id, ok: true, result };
      self.postMessage(response);
      return;
    }

    if (req.type === "analyze-percussion") {
      const result = analyzePercussion(req.samples, req.sampleRate, {
        sensitivity: req.sensitivity,
        silenceThreshold: req.silenceThreshold,
      });
      const response: AnalysisWorkerResponse = { id: req.id, ok: true, result };
      self.postMessage(response);
      return;
    }
  } catch (err) {
    const response: AnalysisWorkerResponse = {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : "Audio analysis failed.",
    };
    self.postMessage(response);
  }
};
