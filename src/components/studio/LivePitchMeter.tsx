"use client";

import React from "react";
import type { LivePitchSnapshot } from "@/hooks/usePitchDetection";

export interface LivePitchMeterProps {
  pitch: LivePitchSnapshot;
  active: boolean;
}

export function LivePitchMeter({ pitch, active }: LivePitchMeterProps) {
  const hasNote = active && pitch.noteName !== null && pitch.frequency !== null;
  const centsOffset = pitch.cents ?? 0;
  const markerPercent = Math.min(100, Math.max(0, 50 + centsOffset));
  const confPercent = Math.round(pitch.confidence * 100);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#22222a] bg-[#0f0f13] px-4 py-3">
      <div className="flex items-center gap-4">
        <div className="flex h-11 w-14 items-center justify-center rounded-md border border-[#2a2a33] bg-[#16161c] font-mono text-lg font-semibold text-[#e8a838] tabular-nums">
          {hasNote ? pitch.noteName : "--"}
        </div>
        <div>
          <p className="font-mono text-xs text-zinc-200 tabular-nums">
            {hasNote
              ? `${pitch.frequency!.toFixed(1)} Hz`
              : active
              ? pitch.isSilent
                ? "Listening (silence)…"
                : "No clear pitch"
              : "Live pitch idle"}
          </p>
          <p className="text-[11px] text-zinc-500">
            {hasNote
              ? `${centsOffset >= 0 ? "+" : ""}${centsOffset} cents · ${confPercent}% confidence`
              : "Hum or whistle during recording for live tracking"}
          </p>
        </div>
      </div>

      <div className="flex w-full items-center gap-3 sm:w-52">
        <span className="font-mono text-[10px] text-zinc-500">-50¢</span>
        <div className="relative h-2 flex-1 rounded-full bg-[#1b1b22]">
          <div className="absolute top-0 bottom-0 left-1/2 w-px bg-zinc-600" />
          <div
            className={`absolute top-1/2 h-3 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-sm transition-[left] duration-75 ${
              hasNote ? "bg-[#e8a838]" : "bg-zinc-700"
            }`}
            style={{ left: `${hasNote ? markerPercent : 50}%` }}
          />
        </div>
        <span className="font-mono text-[10px] text-zinc-500">+50¢</span>
      </div>
    </div>
  );
}
