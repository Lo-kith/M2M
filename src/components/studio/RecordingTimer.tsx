"use client";

import React from "react";
import type { RecordingState } from "@/types/audio";
import { formatDuration } from "@/lib/utils/time";

export interface RecordingTimerProps {
  duration: number;
  recordingState: RecordingState;
}

export function RecordingTimer({ duration, recordingState }: RecordingTimerProps) {
  return (
    <div className="flex items-center gap-2.5 font-mono">
      <span
        className={`h-2 w-2 rounded-full ${
          recordingState === "recording"
            ? "bg-red-500 animate-pulse"
            : recordingState === "paused"
            ? "bg-[#e8a838]"
            : "bg-zinc-600"
        }`}
        aria-hidden="true"
      />
      <span className="text-xl font-medium tracking-wider text-zinc-100 tabular-nums sm:text-2xl">
        {formatDuration(duration)}
      </span>
      <span className="text-[11px] uppercase tracking-widest text-zinc-500">
        {recordingState === "recording"
          ? "Rec"
          : recordingState === "paused"
          ? "Paused"
          : "Standby"}
      </span>
    </div>
  );
}
