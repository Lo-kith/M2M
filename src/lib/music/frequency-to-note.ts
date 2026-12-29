export const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export interface FrequencyToNoteResult {
  midiFloat: number;
  midiNote: number;
  noteName: string;
  pitchClass: string;
  octave: number;
  cents: number;
}

/**
 * Converts a fundamental frequency (Hz) to MIDI note number using standard equal temperament:
 * midi = 69 + 12 * log2(frequency / 440)
 */
export function frequencyToMidiFloat(frequency: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    throw new RangeError("Frequency must be a positive finite number.");
  }
  return 69 + 12 * Math.log2(frequency / 440);
}

export function midiToNoteName(midiNote: number): string {
  const rounded = Math.round(midiNote);
  const noteIndex = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES[noteIndex]}${octave}`;
}

export function frequencyToNote(frequency: number): FrequencyToNoteResult | null {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    return null;
  }

  const midiFloat = frequencyToMidiFloat(frequency);
  const midiNote = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midiNote) * 100);
  const noteIndex = ((midiNote % 12) + 12) % 12;
  const octave = Math.floor(midiNote / 12) - 1;
  const pitchClass = NOTE_NAMES[noteIndex];

  return {
    midiFloat,
    midiNote,
    noteName: `${pitchClass}${octave}`,
    pitchClass,
    octave,
    cents,
  };
}
