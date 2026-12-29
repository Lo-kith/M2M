import type { MusicEvent, PercussionEvent } from "@/types/music";
import { midiToNoteName } from "@/lib/music/frequency-to-note";
import { midiToFrequency } from "@/lib/music/note-to-frequency";
import { clamp } from "@/lib/utils/audio-math";

export function sortMusicEvents(events: MusicEvent[]): MusicEvent[] {
  return [...events].sort((a, b) => a.startTime - b.startTime || a.midiNote - b.midiNote);
}

export function transposeMusicEvents(
  events: MusicEvent[],
  semitones: number
): MusicEvent[] {
  if (semitones === 0) return events;
  return events.map((event) => {
    const nextMidi = clamp(event.midiNote + semitones, 12, 108);
    return {
      ...event,
      midiNote: nextMidi,
      noteName: midiToNoteName(nextMidi),
      frequency: midiToFrequency(nextMidi),
    };
  });
}

/**
 * Quantizes note start times (and optionally durations) to the nearest grid division.
 */
export function quantizeMusicEvents(
  events: MusicEvent[],
  bpm: number,
  division: 4 | 8 | 16 = 8
): MusicEvent[] {
  if (bpm <= 0) return events;
  const beatSeconds = 60 / bpm;
  const gridSeconds = beatSeconds / (division / 4);

  return sortMusicEvents(
    events.map((event) => {
      const snappedStart = Math.max(
        0,
        Math.round(event.startTime / gridSeconds) * gridSeconds
      );
      const snappedDuration = Math.max(
        gridSeconds * 0.5,
        Math.round(event.duration / gridSeconds) * gridSeconds
      );
      return {
        ...event,
        startTime: snappedStart,
        duration: snappedDuration,
      };
    })
  );
}

export function quantizePercussionEvents(
  events: PercussionEvent[],
  bpm: number,
  division: 8 | 16 = 16
): PercussionEvent[] {
  if (bpm <= 0) return events;
  const beatSeconds = 60 / bpm;
  const gridSeconds = beatSeconds / (division / 4);

  return [...events]
    .map((event) => ({
      ...event,
      startTime: Math.max(
        0,
        Math.round(event.startTime / gridSeconds) * gridSeconds
      ),
    }))
    .sort((a, b) => a.startTime - b.startTime);
}

export function updateMusicEvent(
  events: MusicEvent[],
  id: string,
  patch: Partial<Pick<MusicEvent, "midiNote" | "startTime" | "duration" | "velocity">>
): MusicEvent[] {
  return sortMusicEvents(
    events.map((event) => {
      if (event.id !== id) return event;
      const midiNote =
        patch.midiNote !== undefined
          ? clamp(Math.round(patch.midiNote), 12, 108)
          : event.midiNote;
      const startTime =
        patch.startTime !== undefined
          ? Math.max(0, patch.startTime)
          : event.startTime;
      const duration =
        patch.duration !== undefined
          ? Math.max(0.05, patch.duration)
          : event.duration;
      const velocity =
        patch.velocity !== undefined
          ? clamp(patch.velocity, 0.05, 1)
          : event.velocity;

      return {
        ...event,
        midiNote,
        noteName: midiToNoteName(midiNote),
        frequency: midiToFrequency(midiNote),
        startTime,
        duration,
        velocity,
      };
    })
  );
}

export function removeMusicEvent(events: MusicEvent[], id: string): MusicEvent[] {
  return events.filter((event) => event.id !== id);
}

export function createManualMusicEvent(
  midiNote: number,
  startTime: number,
  duration = 0.4
): MusicEvent {
  const safeMidi = clamp(Math.round(midiNote), 12, 108);
  return {
    id: `note-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    midiNote: safeMidi,
    noteName: midiToNoteName(safeMidi),
    frequency: midiToFrequency(safeMidi),
    startTime: Math.max(0, startTime),
    duration: Math.max(0.05, duration),
    velocity: 0.8,
    confidence: 1,
  };
}
