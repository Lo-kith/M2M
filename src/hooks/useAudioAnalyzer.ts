"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  MelodyAnalysisResult,
  PercussionAnalysisResult,
  PitchAlgorithm,
} from "@/types/music";
import { trackPitch } from "@/lib/detection/pitch-tracker";
import { segmentPitchFramesToNotes } from "@/lib/music/note-segmentation";
import { estimateTempoFromTimestamps } from "@/lib/detection/tempo-detection";
import { analyzePercussion } from "@/lib/detection/rhythm-detection";
import type {
  AnalysisWorkerRequest,
  AnalysisWorkerResponse,
} from "@/workers/audio-analysis.worker";

export function useAudioAnalyzer() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const runInWorker = useCallback(
    <T extends MelodyAnalysisResult | PercussionAnalysisResult>(
      payload: AnalysisWorkerRequest
    ): Promise<T> => {
      return new Promise<T>((resolve, reject) => {
        try {
          if (!workerRef.current) {
            workerRef.current = new Worker(
              new URL("../workers/audio-analysis.worker.ts", import.meta.url),
              { type: "module" }
            );
          }

          const worker = workerRef.current;
          const handleMessage = (event: MessageEvent<AnalysisWorkerResponse>) => {
            if (event.data.id !== payload.id) return;
            worker.removeEventListener("message", handleMessage);
            worker.removeEventListener("error", handleError);
            if (event.data.ok) {
              resolve(event.data.result as T);
            } else {
              reject(new Error(event.data.error));
            }
          };

          const handleError = (err: ErrorEvent) => {
            worker.removeEventListener("message", handleMessage);
            worker.removeEventListener("error", handleError);
            reject(new Error(err.message || "Worker analysis error."));
          };

          worker.addEventListener("message", handleMessage);
          worker.addEventListener("error", handleError);

          // Transfer a copy so the original AudioBuffer remains intact for playback.
          const copy = new Float32Array(payload.samples);
          worker.postMessage({ ...payload, samples: copy }, [copy.buffer]);
        } catch (err) {
          reject(err);
        }
      });
    },
    []
  );

  const analyzeMelodyBuffer = useCallback(
    async (
      audioBuffer: AudioBuffer,
      options: {
        algorithm: PitchAlgorithm;
        confidenceThreshold: number;
        silenceThreshold: number;
        minNoteDuration: number;
      }
    ): Promise<MelodyAnalysisResult | null> => {
      setIsAnalyzing(true);
      setError(null);
      const samples = audioBuffer.getChannelData(0);
      const sampleRate = audioBuffer.sampleRate;
      const requestId = `mel-${Date.now()}`;

      try {
        return await runInWorker<MelodyAnalysisResult>({
          id: requestId,
          type: "analyze-melody",
          samples,
          sampleRate,
          ...options,
        });
      } catch {
        // Fallback to direct main-thread DSP if Web Workers fail to load.
        try {
          const frames = trackPitch(samples, sampleRate, {
            algorithm: options.algorithm,
            confidenceThreshold: options.confidenceThreshold,
            silenceThreshold: options.silenceThreshold,
          });
          const notes = segmentPitchFramesToNotes(frames, {
            minNoteDuration: options.minNoteDuration,
          });
          const tempo = estimateTempoFromTimestamps(notes.map((n) => n.startTime));
          return {
            mode: "melody",
            algorithm: options.algorithm,
            duration: audioBuffer.duration,
            sampleRate,
            frames,
            notes,
            tempo,
            analyzedAt: Date.now(),
          };
        } catch (fallbackErr) {
          setError(
            fallbackErr instanceof Error
              ? fallbackErr.message
              : "Melody analysis failed."
          );
          return null;
        }
      } finally {
        setIsAnalyzing(false);
      }
    },
    [runInWorker]
  );

  const analyzePercussionBuffer = useCallback(
    async (
      audioBuffer: AudioBuffer,
      options: { sensitivity: number; silenceThreshold: number }
    ): Promise<PercussionAnalysisResult | null> => {
      setIsAnalyzing(true);
      setError(null);
      const samples = audioBuffer.getChannelData(0);
      const sampleRate = audioBuffer.sampleRate;
      const requestId = `perc-${Date.now()}`;

      try {
        return await runInWorker<PercussionAnalysisResult>({
          id: requestId,
          type: "analyze-percussion",
          samples,
          sampleRate,
          ...options,
        });
      } catch {
        try {
          return analyzePercussion(samples, sampleRate, options);
        } catch (fallbackErr) {
          setError(
            fallbackErr instanceof Error
              ? fallbackErr.message
              : "Percussion analysis failed."
          );
          return null;
        }
      } finally {
        setIsAnalyzing(false);
      }
    },
    [runInWorker]
  );

  return {
    isAnalyzing,
    error,
    analyzeMelodyBuffer,
    analyzePercussionBuffer,
  };
}
