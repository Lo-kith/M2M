"use client";

import { useEffect, useState } from "react";
import type { PitchAlgorithm } from "@/types/music";
import { detectPitchYin } from "@/lib/detection/yin";
import { detectPitchAutocorrelation } from "@/lib/detection/autocorrelation";
import { frequencyToNote } from "@/lib/music/frequency-to-note";

export interface LivePitchSnapshot {
  frequency: number | null;
  noteName: string | null;
  cents: number | null;
  confidence: number;
  isSilent: boolean;
}

const EMPTY_PITCH: LivePitchSnapshot = {
  frequency: null,
  noteName: null,
  cents: null,
  confidence: 0,
  isSilent: true,
};

/**
 * Lightweight real-time pitch readout for the Studio while recording.
 * Samples the AnalyserNode at ~12 Hz to keep CPU overhead minimal.
 */
export function usePitchDetection(
  analyserNode: AnalyserNode | null,
  active: boolean,
  algorithm: PitchAlgorithm = "yin",
  silenceThreshold = 0.01
): LivePitchSnapshot {
  const [snapshot, setSnapshot] = useState<LivePitchSnapshot>(EMPTY_PITCH);

  useEffect(() => {
    if (!active || !analyserNode) {
      return;
    }

    const buffer = new Float32Array(analyserNode.fftSize);
    const detector =
      algorithm === "autocorrelation" ? detectPitchAutocorrelation : detectPitchYin;
    const sampleRate = analyserNode.context.sampleRate;

    const timer = window.setInterval(() => {
      analyserNode.getFloatTimeDomainData(buffer);
      const result = detector(buffer, sampleRate, { silenceThreshold });

      if (result.isSilent || result.frequency === null || result.confidence < 0.55) {
        setSnapshot({
          frequency: null,
          noteName: null,
          cents: null,
          confidence: result.confidence,
          isSilent: result.isSilent,
        });
        return;
      }

      const note = frequencyToNote(result.frequency);
      setSnapshot({
        frequency: result.frequency,
        noteName: note?.noteName ?? null,
        cents: note?.cents ?? null,
        confidence: result.confidence,
        isSilent: false,
      });
    }, 85);

    return () => {
      window.clearInterval(timer);
    };
  }, [active, algorithm, analyserNode, silenceThreshold]);

  return active && analyserNode ? snapshot : EMPTY_PITCH;
}
