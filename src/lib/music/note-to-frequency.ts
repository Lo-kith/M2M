const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

/**
 * Converts a MIDI note number to frequency (Hz) using equal temperament (A4 = 440 Hz).
 */
export function midiToFrequency(midiNote: number): number {
  if (!Number.isFinite(midiNote)) {
    throw new RangeError("MIDI note must be a finite number.");
  }
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

/**
 * Parses a scientific pitch name like "C4", "F#3", or "Bb5" into a MIDI note number.
 */
export function noteNameToMidi(noteName: string): number | null {
  const match = noteName.trim().match(/^([A-Ga-g][#b]?)(-?\d)$/);
  if (!match) return null;

  const rawPitch = match[1];
  const normalizedPitch =
    rawPitch.charAt(0).toUpperCase() + rawPitch.slice(1).toLowerCase();
  const semitone = NOTE_TO_SEMITONE[normalizedPitch];
  if (semitone === undefined) return null;

  const octave = parseInt(match[2], 10);
  return (octave + 1) * 12 + semitone;
}

export function noteNameToFrequency(noteName: string): number | null {
  const midi = noteNameToMidi(noteName);
  if (midi === null) return null;
  return midiToFrequency(midi);
}
