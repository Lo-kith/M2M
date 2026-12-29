import { describe, expect, it } from "vitest";
import {
  frequencyToMidiFloat,
  frequencyToNote,
  midiToNoteName,
} from "@/lib/music/frequency-to-note";
import {
  midiToFrequency,
  noteNameToFrequency,
  noteNameToMidi,
} from "@/lib/music/note-to-frequency";

describe("frequency / MIDI note conversion", () => {
  it("converts A4 (440 Hz) to MIDI 69 with 0 cents deviation", () => {
    expect(frequencyToMidiFloat(440)).toBeCloseTo(69, 6);
    const note = frequencyToNote(440);
    expect(note).not.toBeNull();
    expect(note?.midiNote).toBe(69);
    expect(note?.noteName).toBe("A4");
    expect(note?.cents).toBe(0);
  });

  it("converts middle C (261.6256 Hz) to C4 (MIDI 60)", () => {
    const note = frequencyToNote(261.6256);
    expect(note?.midiNote).toBe(60);
    expect(note?.noteName).toBe("C4");
  });

  it("round-trips MIDI numbers and frequencies accurately", () => {
    for (let midi = 36; midi <= 96; midi++) {
      const freq = midiToFrequency(midi);
      const back = frequencyToMidiFloat(freq);
      expect(back).toBeCloseTo(midi, 5);
      expect(noteNameToMidi(midiToNoteName(midi))).toBe(midi);
    }
  });

  it("parses sharps and flats properly", () => {
    expect(noteNameToMidi("F#3")).toBe(54);
    expect(noteNameToMidi("Gb3")).toBe(54);
    expect(noteNameToMidi("Bb4")).toBe(70);
    expect(noteNameToFrequency("A3")).toBeCloseTo(220, 4);
    expect(noteNameToMidi("invalid")).toBeNull();
  });

  it("rejects non-positive frequencies", () => {
    expect(frequencyToNote(0)).toBeNull();
    expect(frequencyToNote(-120)).toBeNull();
    expect(() => frequencyToMidiFloat(0)).toThrow(RangeError);
  });
});
