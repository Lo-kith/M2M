"use client";

import React from "react";
import { Mic, Square, Pause, Play, Trash2, Download } from "lucide-react";
import type { RecordingState } from "@/types/audio";
import { Button } from "@/components/ui/Button";

export interface RecordingControlsProps {
  recordingState: RecordingState;
  hasActiveRecording: boolean;
  isBusy: boolean;
  onStart: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
  onClear: () => void;
  onExport: () => void;
}

export function RecordingControls({
  recordingState,
  hasActiveRecording,
  isBusy,
  onStart,
  onStop,
  onPause,
  onResume,
  onClear,
  onExport,
}: RecordingControlsProps) {
  const isIdle = recordingState === "idle";
  const isRecording = recordingState === "recording";
  const isPaused = recordingState === "paused";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {isIdle ? (
          <Button
            variant="record"
            size="lg"
            onClick={onStart}
            disabled={isBusy}
          >
            <Mic className="h-4 w-4" />
            <span>Start Recording</span>
          </Button>
        ) : (
          <>
            <Button variant="secondary" size="lg" onClick={onStop}>
              <Square className="h-4 w-4 fill-current text-red-400" />
              <span>Stop Recording</span>
            </Button>

            {isRecording ? (
              <Button variant="secondary" size="lg" onClick={onPause}>
                <Pause className="h-4 w-4" />
                <span>Pause</span>
              </Button>
            ) : isPaused ? (
              <Button variant="primary" size="lg" onClick={onResume}>
                <Play className="h-4 w-4 fill-current" />
                <span>Resume</span>
              </Button>
            ) : null}
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="md"
          onClick={onExport}
          disabled={!hasActiveRecording || !isIdle}
        >
          <Download className="h-4 w-4" />
          <span>Export WAV</span>
        </Button>

        <Button
          variant="danger"
          size="md"
          onClick={onClear}
          disabled={!hasActiveRecording || !isIdle}
        >
          <Trash2 className="h-4 w-4" />
          <span>Clear Recording</span>
        </Button>
      </div>
    </div>
  );
}
