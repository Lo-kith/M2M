import type { MusicEvent, PitchFrame } from "@/types/music";
import { midiToNoteName } from "@/lib/music/frequency-to-note";
import { midiToFrequency } from "@/lib/music/note-to-frequency";

export interface NoteSegmentationOptions {
  minNoteDuration?: number; // seconds, drops spurious micro-blips
  maxGapSeconds?: number; // merges brief silence/glitch inside a sustained note
  pitchToleranceSemitones?: number; // allows slight vibrato without splitting
}

/**
 * Segments smoothed pitch frames into discrete instrument-independent MusicEvents.
 * Merges consecutive frames sharing the same MIDI pitch so a single continuous hum
 * produces one clean note event instead of dozens of fragments.
 */
export function segmentPitchFramesToNotes(
  frames: PitchFrame[],
  options: NoteSegmentationOptions = {}
): MusicEvent[] {
  const minNoteDuration = options.minNoteDuration ?? 0.08;
  const maxGapSeconds = options.maxGapSeconds ?? 0.06;

  if (frames.length === 0) return [];

  const hopDuration =
    frames.length >= 2
      ? Math.max(0.005, frames[1].time - frames[0].time)
      : 0.02;

  // Estimate peak RMS for velocity normalization
  let maxRms = 0;
  for (const frame of frames) {
    if (!frame.isSilent && frame.rms > maxRms) {
      maxRms = frame.rms;
    }
  }
  const rmsNormalizer = maxRms > 1e-5 ? maxRms : 0.25;

  interface DraftNote {
    midiNote: number;
    startTime: number;
    endTime: number;
    rmsSum: number;
    confSum: number;
    count: number;
  }

  const drafts: DraftNote[] = [];
  let active: DraftNote | null = null;
  let unvoicedSince: number | null = null;

  const commitActive = () => {
    if (!active) return;
    const duration = active.endTime - active.startTime;
    if (duration >= minNoteDuration) {
      drafts.push(active);
    }
    active = null;
    unvoicedSince = null;
  };

  for (const frame of frames) {
    const isVoiced = !frame.isSilent && frame.midiNote !== null;

    if (!isVoiced || frame.midiNote === null) {
      if (active) {
        if (unvoicedSince === null) {
          unvoicedSince = frame.time;
        }
        if (frame.time - unvoicedSince > maxGapSeconds) {
          commitActive();
        }
      }
      continue;
    }

    if (!active) {
      active = {
        midiNote: frame.midiNote,
        startTime: frame.time,
        endTime: frame.time + hopDuration,
        rmsSum: frame.rms,
        confSum: frame.confidence,
        count: 1,
      };
      unvoicedSince = null;
      continue;
    }

    // Same note (including across a brief gap) -> extend
    if (frame.midiNote === active.midiNote) {
      active.endTime = frame.time + hopDuration;
      active.rmsSum += frame.rms;
      active.confSum += frame.confidence;
      active.count += 1;
      unvoicedSince = null;
    } else {
      // Pitch changed -> commit previous note and start new note
      commitActive();
      active = {
        midiNote: frame.midiNote,
        startTime: frame.time,
        endTime: frame.time + hopDuration,
        rmsSum: frame.rms,
        confSum: frame.confidence,
        count: 1,
      };
      unvoicedSince = null;
    }
  }

  commitActive();

  // Merge adjacent identical notes separated only by tiny silence gaps
  const merged: DraftNote[] = [];
  for (const draft of drafts) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.midiNote === draft.midiNote &&
      draft.startTime - prev.endTime <= maxGapSeconds
    ) {
      prev.endTime = draft.endTime;
      prev.rmsSum += draft.rmsSum;
      prev.confSum += draft.confSum;
      prev.count += draft.count;
    } else {
      merged.push({ ...draft });
    }
  }

  return merged.map((note, idx) => {
    const avgRms = note.rmsSum / note.count;
    const avgConf = note.confSum / note.count;
    const velocity = Math.min(1, Math.max(0.2, avgRms / rmsNormalizer));
    const duration = Math.max(minNoteDuration, note.endTime - note.startTime);

    return {
      id: `note-${idx + 1}-${Math.round(note.startTime * 1000)}`,
      midiNote: note.midiNote,
      noteName: midiToNoteName(note.midiNote),
      frequency: midiToFrequency(note.midiNote),
      startTime: note.startTime,
      duration,
      velocity,
      confidence: Math.min(1, Math.max(0, avgConf)),
    };
  });
}
