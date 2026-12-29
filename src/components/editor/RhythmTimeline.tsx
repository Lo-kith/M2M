"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import type { PercussionCategory, PercussionEvent } from "@/types/music";
import { getInstrumentById } from "@/config/instruments";

export interface RhythmTimelineProps {
  events: PercussionEvent[];
  duration: number;
  instrumentId: string;
  playheadTime: number;
  onUpdateCategory: (id: string, category: PercussionCategory) => void;
  onDeleteEvent: (id: string) => void;
  onAddEvent: (category: PercussionCategory, startTime: number) => void;
  onPadHit: (category: PercussionCategory) => void;
}

const CATEGORIES: { id: PercussionCategory; label: string; colorClass: string }[] = [
  { id: "kick", label: "Kick-like", colorClass: "bg-[#e8a838] text-[#0a0a0b]" },
  { id: "bass", label: "Bass-like", colorClass: "bg-amber-600/90 text-zinc-950" },
  { id: "snare", label: "Snare-like", colorClass: "bg-zinc-200 text-[#0a0a0b]" },
  { id: "hihat", label: "Hi-hat-like", colorClass: "bg-teal-400 text-[#0a0a0b]" },
  { id: "other", label: "Other", colorClass: "bg-zinc-500 text-zinc-950" },
];

const PIXELS_PER_SECOND = 150;
const LANE_HEIGHT = 40;
const LABEL_WIDTH = 136;

export function RhythmTimeline({
  events,
  duration,
  instrumentId,
  playheadTime,
  onUpdateCategory,
  onDeleteEvent,
  onAddEvent,
  onPadHit,
}: RhythmTimelineProps) {
  const instrument = getInstrumentById(instrumentId);
  const timelineSeconds = Math.max(
    4,
    duration,
    events.reduce((max, e) => Math.max(max, e.startTime + 0.5), 0)
  );
  const gridWidth = Math.ceil(timelineSeconds * PIXELS_PER_SECOND);

  const secondMarkers: number[] = [];
  for (let s = 0; s <= Math.ceil(timelineSeconds); s++) {
    secondMarkers.push(s);
  }

  return (
    <div className="space-y-4">
      {/* Playable drum pad preview */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {CATEGORIES.map((cat) => {
          const mappedLabel = instrument?.percussionMapping?.[cat.id] ?? cat.label;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onPadHit(cat.id)}
              className="flex flex-col items-start rounded-md border border-[#282832] bg-[#141418] px-3 py-2.5 text-left transition-colors hover:border-[#e8a838]/60 hover:bg-[#1a1a21] active:scale-[0.98] cursor-pointer"
            >
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                {cat.label}
              </span>
              <span className="mt-0.5 truncate text-xs font-medium text-zinc-100">
                {mappedLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Multi-lane rhythm timeline */}
      <div className="overflow-x-auto rounded-lg border border-[#24242b] bg-[#0e0e11]">
        <div className="relative flex" style={{ width: LABEL_WIDTH + gridWidth }}>
          <div
            className="sticky left-0 z-10 shrink-0 border-r border-[#24242b] bg-[#121216]"
            style={{ width: LABEL_WIDTH }}
          >
            <div className="h-6 border-b border-[#24242b] bg-[#141418]" />
            {CATEGORIES.map((cat) => {
              const mappedLabel = instrument?.percussionMapping?.[cat.id] ?? cat.label;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onPadHit(cat.id)}
                  style={{ height: LANE_HEIGHT }}
                  className="flex w-full flex-col justify-center border-b border-[#1c1c23] px-3 text-left hover:bg-[#1b1b22] cursor-pointer"
                >
                  <span className="truncate text-xs font-medium text-zinc-200">
                    {mappedLabel}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative" style={{ width: gridWidth }}>
            <div className="relative h-6 border-b border-[#24242b] bg-[#141418]">
              {secondMarkers.map((sec) => (
                <div
                  key={sec}
                  style={{ left: sec * PIXELS_PER_SECOND }}
                  className="absolute top-0 bottom-0 border-l border-[#26262f] pl-1 font-mono text-[10px] leading-6 text-zinc-500"
                >
                  {sec}s
                </div>
              ))}
            </div>

            <div className="relative">
              {CATEGORIES.map((cat) => {
                const laneEvents = events.filter((ev) => ev.category === cat.id);
                return (
                  <div
                    key={cat.id}
                    style={{ height: LANE_HEIGHT }}
                    onDoubleClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const t = Math.max(0, (e.clientX - rect.left) / PIXELS_PER_SECOND);
                      onAddEvent(cat.id, t);
                      onPadHit(cat.id);
                    }}
                    className="relative border-b border-[#1a1a21] bg-[#101014]"
                  >
                    {secondMarkers.map((sec) => (
                      <div
                        key={`l-${cat.id}-${sec}`}
                        style={{ left: sec * PIXELS_PER_SECOND }}
                        className="pointer-events-none absolute top-0 bottom-0 border-l border-[#1d1d24]"
                      />
                    ))}

                    {laneEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onPadHit(cat.id)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          onDeleteEvent(ev.id);
                        }}
                        title={`${cat.label} @ ${ev.startTime.toFixed(2)}s · Intensity ${Math.round(
                          ev.intensity * 100
                        )}% (right-click to delete)`}
                        style={{
                          left: ev.startTime * PIXELS_PER_SECOND,
                          opacity: 0.55 + ev.intensity * 0.45,
                        }}
                        className={`absolute top-2 bottom-2 w-4 -translate-x-1/2 rounded-sm transition-transform hover:scale-110 cursor-pointer ${cat.colorClass}`}
                      />
                    ))}
                  </div>
                );
              })}

              {playheadTime > 0 && (
                <div
                  style={{ left: playheadTime * PIXELS_PER_SECOND }}
                  className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-zinc-100"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Event list for quick category reassignment */}
      {events.length > 0 && (
        <div className="max-h-48 overflow-y-auto rounded-md border border-[#22222a] bg-[#0f0f13]">
          <div className="divide-y divide-[#1b1b22]">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <span className="font-mono text-zinc-400 tabular-nums">
                  {ev.startTime.toFixed(2)}s · {Math.round(ev.intensity * 100)}% ·{" "}
                  {ev.features.centroidHz > 0
                    ? `${Math.round(ev.features.centroidHz)} Hz`
                    : "Manual"}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={ev.category}
                    onChange={(e) =>
                      onUpdateCategory(ev.id, e.target.value as PercussionCategory)
                    }
                    className="rounded border border-[#2a2a33] bg-[#16161c] px-2 py-1 text-xs text-zinc-200 focus:border-[#e8a838] focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    aria-label="Delete percussion event"
                    className="rounded p-1 text-zinc-500 hover:bg-[#1e1e25] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-[11px] text-zinc-500">
        Tip: Double-click any lane to add a hit, right-click a hit to remove it, or reassign categories below.
      </p>
    </div>
  );
}
