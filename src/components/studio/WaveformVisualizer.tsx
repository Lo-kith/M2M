"use client";

import React, { useEffect, useMemo, useRef } from "react";
import type { RecordingState } from "@/types/audio";
import type { RecordingItem } from "@/types/recording";
import { WAVEFORM_OVERVIEW_BARS } from "@/config/audio-settings";
import { extractWaveformPeaks } from "@/lib/audio/audio-buffer";
import { computeRmsFromByteTimeDomain, rmsToDb } from "@/lib/utils/audio-math";
import {
  drawIdleWaveform,
  drawLiveWaveform,
  drawWaveformOverview,
} from "@/lib/audio/waveform";

export interface WaveformVisualizerProps {
  analyserNode: AnalyserNode | null;
  recordingState: RecordingState;
  activeRecording: RecordingItem | null;
  playbackProgress: number;
  onSeek?: (ratio: number) => void;
}

export function WaveformVisualizer({
  analyserNode,
  recordingState,
  activeRecording,
  playbackProgress,
  onSeek,
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const meterBarRef = useRef<HTMLDivElement | null>(null);
  const meterLabelRef = useRef<HTMLSpanElement | null>(null);

  const peaks = useMemo(() => {
    if (!activeRecording) return [];
    return extractWaveformPeaks(activeRecording.audioBuffer, WAVEFORM_OVERVIEW_BARS);
  }, [activeRecording]);

  // Live microphone waveform animation loop using requestAnimationFrame.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analyserNode || recordingState === "idle") {
      return;
    }

    const bufferLength = analyserNode.fftSize;
    const dataArray = new Uint8Array(bufferLength);
    let rafId = 0;

    const renderFrame = () => {
      if (recordingState === "recording") {
        analyserNode.getByteTimeDomainData(dataArray);
        drawLiveWaveform(canvas, dataArray, true);

        const rms = computeRmsFromByteTimeDomain(dataArray);
        const db = rmsToDb(rms);
        const pct = Math.min(100, Math.max(0, ((db + 60) / 60) * 100));
        if (meterBarRef.current) {
          meterBarRef.current.style.width = `${pct.toFixed(1)}%`;
        }
        if (meterLabelRef.current) {
          meterLabelRef.current.textContent =
            db <= -59 ? "-∞ dB" : `${db.toFixed(1)} dB`;
        }
      } else {
        drawLiveWaveform(canvas, dataArray, false);
        if (meterBarRef.current) {
          meterBarRef.current.style.width = "0%";
        }
        if (meterLabelRef.current) {
          meterLabelRef.current.textContent = "PAUSED";
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [analyserNode, recordingState]);

  // Static overview waveform (idle state) and resize handling.
  useEffect(() => {
    if (recordingState !== "idle" && analyserNode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const drawStatic = () => {
      if (peaks.length > 0) {
        drawWaveformOverview(canvas, peaks, playbackProgress);
      } else {
        drawIdleWaveform(canvas);
      }
    };

    drawStatic();

    const observer = new ResizeObserver(drawStatic);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [analyserNode, peaks, playbackProgress, recordingState]);

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (recordingState !== "idle" || !activeRecording || !onSeek) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    onSeek(ratio);
  };

  const isLive = recordingState !== "idle";
  const canSeek = !isLive && Boolean(activeRecording) && Boolean(onSeek);

  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden rounded-lg border border-[#24242b] bg-[#0e0e11]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className={`block h-44 w-full sm:h-52 ${canSeek ? "cursor-pointer" : "cursor-default"}`}
          aria-label={isLive ? "Live microphone waveform" : "Recorded audio waveform"}
        />

        {!isLive && !activeRecording && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <p className="text-sm font-medium text-zinc-400">
              Ready to capture audio
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Press Start Recording to allow microphone access and see your live waveform.
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-2">
          <span className="rounded bg-[#141418]/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400 border border-[#24242b]">
            {isLive
              ? recordingState === "recording"
                ? "Live Input"
                : "Paused"
              : activeRecording
              ? `${activeRecording.sampleRate} Hz · Mono PCM`
              : "Waveform"}
          </span>
        </div>
      </div>

      {/* Input level bar (shown during live recording/pause) */}
      <div className="flex items-center gap-3">
        <span className="w-16 shrink-0 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
          {isLive ? "Level" : "Preview"}
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1a1a20]">
          {isLive ? (
            <div
              ref={meterBarRef}
              className="h-full w-0 rounded-full bg-[#e8a838] transition-[width] duration-75"
            />
          ) : (
            <div
              className="h-full rounded-full bg-zinc-600 transition-[width] duration-75"
              style={{ width: `${Math.min(100, Math.max(0, playbackProgress * 100))}%` }}
            />
          )}
        </div>
        <span
          ref={isLive ? meterLabelRef : undefined}
          className="w-14 shrink-0 text-right font-mono text-[11px] text-zinc-400 tabular-nums"
        >
          {isLive ? "-∞ dB" : activeRecording ? "Click bar" : "Idle"}
        </span>
      </div>
    </div>
  );
}
