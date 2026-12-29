import { describe, expect, it } from "vitest";
import type { PitchFrame } from "@/types/music";
import { segmentPitchFramesToNotes } from "@/lib/music/note-segmentation";
import { encodeMelodyToMidi, encodePercussionToMidi } from "@/lib/music/midi-converter";
import { transposeMusicEvents, quantizeMusicEvents } from "@/lib/music/music-events";

function makeFrame(time: number, midiNote: number | null, rms = 0.2): PitchFrame {
  return {
    time,
    frequency: midiNote !== null ? 440 * Math.pow(2, (midiNote - 69) / 12) : null,
    midiFloat: midiNote,
    midiNote,
    cents: midiNote !== null ? 0 : null,
    confidence: midiNote !== null ? 0.92 : 0,
    rms: midiNote !== null ? rms : 0,
    isSilent: midiNote === null,
  };
}

describe("note segmentation and MIDI conversion", () => {
  it("merges consecutive frames of one sustained hum into a single note", () => {
    const frames: PitchFrame[] = [];
    for (let i = 0; i < 20; i++) {
      frames.push(makeFrame(i * 0.02, 60)); // 400ms of C4
    }
    const notes = segmentPitchFramesToNotes(frames, { minNoteDuration: 0.08 });
    expect(notes).toHaveLength(1);
    expect(notes[0].midiNote).toBe(60);
    expect(notes[0].noteName).toBe("C4");
    expect(notes[0].duration).toBeGreaterThan(0.35);
  });

  it("splits distinct note transitions and drops micro-blips", () => {
    const frames: PitchFrame[] = [];
    // 10 frames of C4
    for (let i = 0; i < 10; i++) frames.push(makeFrame(i * 0.02, 60));
    // 1 frame blip of D#4 (20ms — should be dropped)
    frames.push(makeFrame(0.2, 63));
    // 10 frames of E4
    for (let i = 11; i < 21; i++) frames.push(makeFrame(i * 0.02, 64));

    const notes = segmentPitchFramesToNotes(frames, { minNoteDuration: 0.08 });
    expect(notes.map((n) => n.midiNote)).toEqual([60, 64]);
  });

  it("transposes and quantizes music events accurately", () => {
    const frames: PitchFrame[] = [];
    for (let i = 0; i < 15; i++) frames.push(makeFrame(0.03 + i * 0.02, 60));
    const notes = segmentPitchFramesToNotes(frames);
    const transposed = transposeMusicEvents(notes, 12);
    expect(transposed[0].midiNote).toBe(72);
    expect(transposed[0].noteName).toBe("C5");

    const quantized = quantizeMusicEvents(notes, 120, 8); // 0.25s grid
    expect(quantized[0].startTime).toBeCloseTo(0, 4);
  });

  it("encodes valid SMF Format 0 MIDI headers for melody and percussion", async () => {
    const melodyBlob = encodeMelodyToMidi(
      [
        {
          id: "n1",
          midiNote: 60,
          noteName: "C4",
          frequency: 261.63,
          startTime: 0,
          duration: 0.5,
          velocity: 0.8,
          confidence: 0.9,
        },
      ],
      120
    );
    const melBytes = new Uint8Array(await melodyBlob.arrayBuffer());
    expect(String.fromCharCode(...melBytes.slice(0, 4))).toBe("MThd");
    expect(String.fromCharCode(...melBytes.slice(14, 18))).toBe("MTrk");

    const percBlob = encodePercussionToMidi(
      [
        {
          id: "p1",
          category: "kick",
          startTime: 0,
          duration: 0.15,
          intensity: 0.9,
          confidence: 0.8,
          features: {
            centroidHz: 150,
            lowEnergyRatio: 0.8,
            midEnergyRatio: 0.1,
            highEnergyRatio: 0.1,
            zeroCrossingRate: 0.02,
          },
        },
      ],
      120
    );
    const percBytes = new Uint8Array(await percBlob.arrayBuffer());
    expect(String.fromCharCode(...percBytes.slice(0, 4))).toBe("MThd");
    expect(percBytes.length).toBeGreaterThan(28);
  });
});
