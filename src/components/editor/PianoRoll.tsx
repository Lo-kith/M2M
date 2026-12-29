"use client";

import React, { useMemo, useRef, useState } from "react";
import { Trash2, ArrowUp, ArrowDown, Plus, Minus } from "lucide-react";
import type { MusicEvent } from "@/types/music";
import { midiToNoteName } from "@/lib/music/frequency-to-note";
import { Button } from "@/components/ui/Button";

export interface PianoRollProps {
  events: MusicEvent[];
  duration: number;
  playheadTime: number;
  transposeSemitones: number;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<MusicEvent, "midiNote" | "startTime" | "duration" | "velocity">>
  ) => void;
  onDeleteNote: (id: string) => void;
  onAddNote: (midiNote: number, startTime: number) => void;
  onAuditionNote?: (midiNote: number) => void;
}

const ROW_HEIGHT = 22;
const PIXELS_PER_SECOND = 140;
const LABEL_WIDTH = 52;

const BLACK_KEY_OFFSETS = new Set([1, 3, 6, 8, 10]);

export function PianoRoll({
  events,
  duration,
  playheadTime,
  transposeSemitones,
  onUpdateNote,
  onDeleteNote,
  onAddNote,
  onAuditionNote,
}: PianoRollProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragStateRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    originTime: number;
    originMidi: number;
  } | null>(null);

  const { minMidi, maxMidi, midiRows } = useMemo(() => {
    if (events.length === 0) {
      const lo = 52;
      const hi = 72;
      const rows: number[] = [];
      for (let m = hi; m >= lo; m--) rows.push(m);
      return { minMidi: lo, maxMidi: hi, midiRows: rows };
    }

    let lo = Infinity;
    let hi = -Infinity;
    for (const ev of events) {
      lo = Math.min(lo, ev.midiNote);
      hi = Math.max(hi, ev.midiNote);
    }
    lo = Math.max(36, lo - 4);
    hi = Math.min(96, hi + 4);
    if (hi - lo < 16) {
      lo = Math.max(36, lo - 4);
      hi = Math.min(96, hi + 4);
    }
    const rows: number[] = [];
    for (let m = hi; m >= lo; m--) rows.push(m);
    return { minMidi: lo, maxMidi: hi, midiRows: rows };
  }, [events]);

  const timelineSeconds = Math.max(
    4,
    duration,
    events.reduce((max, ev) => Math.max(max, ev.startTime + ev.duration + 0.5), 0)
  );
  const gridWidth = Math.ceil(timelineSeconds * PIXELS_PER_SECOND);
  const gridHeight = midiRows.length * ROW_HEIGHT;

  const selectedNote = events.find((e) => e.id === selectedId) ?? null;

  const handleGridDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rowIdx = Math.floor(y / ROW_HEIGHT);
    const midi = maxMidi - rowIdx;
    if (midi < minMidi || midi > maxMidi) return;
    const startTime = Math.max(0, x / PIXELS_PER_SECOND);
    onAddNote(midi, startTime);
    onAuditionNote?.(midi + transposeSemitones);
  };

  const handleNotePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    note: MusicEvent
  ) => {
    e.stopPropagation();
    setSelectedId(note.id);
    onAuditionNote?.(note.midiNote + transposeSemitones);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      id: note.id,
      startX: e.clientX,
      startY: e.clientY,
      originTime: note.startTime,
      originMidi: note.midiNote,
    };
  };

  const handleNotePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    dragStateRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);

    const deltaX = e.clientX - drag.startX;
    const deltaY = e.clientY - drag.startY;
    if (Math.abs(deltaX) < 4 && Math.abs(deltaY) < 6) return;

    const deltaTime = deltaX / PIXELS_PER_SECOND;
    const deltaSemitones = -Math.round(deltaY / ROW_HEIGHT);
    onUpdateNote(drag.id, {
      startTime: Math.max(0, drag.originTime + deltaTime),
      midiNote: drag.originMidi + deltaSemitones,
    });
  };

  const secondMarkers: number[] = [];
  for (let s = 0; s <= Math.ceil(timelineSeconds); s++) {
    secondMarkers.push(s);
  }

  return (
    <div className="space-y-3">
      {/* Selected note quick editor bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#22222a] bg-[#0f0f13] px-3 py-2 text-xs">
        {selectedNote ? (
          <>
            <div className="flex flex-wrap items-center gap-3 font-mono text-zinc-300">
              <span className="rounded bg-[#e8a838]/15 px-2 py-0.5 text-[#e8a838] border border-[#e8a838]/40">
                {selectedNote.noteName}
                {transposeSemitones !== 0
                  ? ` → ${midiToNoteName(selectedNote.midiNote + transposeSemitones)}`
                  : ""}
              </span>
              <span className="text-zinc-500">
                Start {selectedNote.startTime.toFixed(2)}s
              </span>
              <span className="text-zinc-500">
                Dur {selectedNote.duration.toFixed(2)}s
              </span>
              <span className="text-zinc-500">
                Conf {Math.round(selectedNote.confidence * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() =>
                  onUpdateNote(selectedNote.id, { midiNote: selectedNote.midiNote + 1 })
                }
                aria-label="Raise note pitch by 1 semitone"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() =>
                  onUpdateNote(selectedNote.id, { midiNote: selectedNote.midiNote - 1 })
                }
                aria-label="Lower note pitch by 1 semitone"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() =>
                  onUpdateNote(selectedNote.id, {
                    duration: Math.max(0.06, selectedNote.duration - 0.08),
                  })
                }
                aria-label="Shorten note duration"
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() =>
                  onUpdateNote(selectedNote.id, {
                    duration: selectedNote.duration + 0.08,
                  })
                }
                aria-label="Extend note duration"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-zinc-400 hover:text-red-400"
                onClick={() => {
                  onDeleteNote(selectedNote.id);
                  setSelectedId(null);
                }}
                aria-label="Delete selected note"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </>
        ) : (
          <p className="text-zinc-500">
            Click a note to edit or audition. Drag to move pitch/timing. Double-click the grid to add a note.
          </p>
        )}
      </div>

      {/* Scrollable Piano Roll */}
      <div className="overflow-x-auto rounded-lg border border-[#24242b] bg-[#0e0e11]">
        <div className="relative flex" style={{ width: LABEL_WIDTH + gridWidth }}>
          {/* Left piano key labels */}
          <div
            className="sticky left-0 z-10 shrink-0 border-r border-[#24242b] bg-[#121216]"
            style={{ width: LABEL_WIDTH }}
          >
            <div className="h-6 border-b border-[#24242b] bg-[#141418]" />
            {midiRows.map((midi) => {
              const isBlack = BLACK_KEY_OFFSETS.has(((midi % 12) + 12) % 12);
              const isC = midi % 12 === 0;
              return (
                <button
                  key={midi}
                  type="button"
                  onClick={() => onAuditionNote?.(midi + transposeSemitones)}
                  style={{ height: ROW_HEIGHT }}
                  className={`flex w-full items-center justify-end border-b border-[#1c1c23] pr-2 font-mono text-[10px] transition-colors cursor-pointer ${
                    isBlack
                      ? "bg-[#121216] text-zinc-500 hover:bg-[#1e1e26]"
                      : isC
                      ? "bg-[#1a1a21] text-zinc-200 hover:bg-[#24242e]"
                      : "bg-[#16161b] text-zinc-400 hover:bg-[#202028]"
                  }`}
                >
                  {midiToNoteName(midi)}
                </button>
              );
            })}
          </div>

          {/* Right note timeline grid */}
          <div className="relative" style={{ width: gridWidth }}>
            {/* Time ruler */}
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

            {/* Grid body */}
            <div
              className="relative"
              style={{ height: gridHeight }}
              onDoubleClick={handleGridDoubleClick}
            >
              {midiRows.map((midi) => {
                const isBlack = BLACK_KEY_OFFSETS.has(((midi % 12) + 12) % 12);
                return (
                  <div
                    key={midi}
                    style={{ height: ROW_HEIGHT }}
                    className={`border-b border-[#18181f] ${
                      isBlack ? "bg-[#0c0c0f]" : "bg-[#101014]"
                    }`}
                  />
                );
              })}

              {/* Vertical second lines */}
              {secondMarkers.map((sec) => (
                <div
                  key={`line-${sec}`}
                  style={{ left: sec * PIXELS_PER_SECOND }}
                  className="pointer-events-none absolute top-0 bottom-0 border-l border-[#1d1d24]"
                />
              ))}

              {/* Detected / edited note blocks */}
              {events.map((note) => {
                if (note.midiNote < minMidi || note.midiNote > maxMidi) return null;
                const rowIndex = maxMidi - note.midiNote;
                const top = rowIndex * ROW_HEIGHT + 2;
                const left = note.startTime * PIXELS_PER_SECOND;
                const width = Math.max(12, note.duration * PIXELS_PER_SECOND - 2);
                const isSelected = note.id === selectedId;

                return (
                  <div
                    key={note.id}
                    role="button"
                    tabIndex={0}
                    onPointerDown={(e) => handleNotePointerDown(e, note)}
                    onPointerUp={handleNotePointerUp}
                    title={`${note.noteName} · ${note.startTime.toFixed(2)}s · ${note.duration.toFixed(2)}s`}
                    style={{
                      top,
                      left,
                      width,
                      height: ROW_HEIGHT - 4,
                    }}
                    className={`absolute flex select-none items-center overflow-hidden rounded-sm px-1.5 font-mono text-[10px] font-medium transition-colors cursor-grab active:cursor-grabbing ${
                      isSelected
                        ? "bg-[#f5bc54] text-[#0a0a0b] ring-1 ring-white/80 z-10"
                        : "bg-[#e8a838]/85 text-[#0a0a0b] hover:bg-[#f0b44a]"
                    }`}
                  >
                    <span className="truncate">{note.noteName}</span>
                  </div>
                );
              })}

              {/* Playhead */}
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
    </div>
  );
}
