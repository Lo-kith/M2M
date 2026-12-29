import type { MusicEvent, PercussionCategory, PercussionEvent } from "@/types/music";
import { clamp } from "@/lib/utils/audio-math";

const TICKS_PER_QUARTER = 480;

const PERCUSSION_GM_MIDI: Record<PercussionCategory, number> = {
  kick: 36, // Acoustic Bass Drum
  snare: 38, // Acoustic Snare
  hihat: 42, // Closed Hi-Hat
  bass: 45, // Low Tom
  other: 39, // Hand Clap / Accent
};

function writeVarLen(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function writeUint32BE(out: number[], value: number): void {
  out.push(
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff
  );
}

function writeUint16BE(out: number[], value: number): void {
  out.push((value >>> 8) & 0xff, value & 0xff);
}

interface RawMidiMessage {
  tick: number;
  order: number; // ensure NoteOff precedes NoteOn on identical ticks
  bytes: number[];
}

function buildSmfBlob(messages: RawMidiMessage[], bpm: number): Blob {
  const safeBpm = clamp(Math.round(bpm || 120), 40, 240);
  const microsPerQuarter = Math.round(60_000_000 / safeBpm);

  const trackData: number[] = [];

  // Tempo meta event at tick 0
  trackData.push(
    0x00,
    0xff,
    0x51,
    0x03,
    (microsPerQuarter >>> 16) & 0xff,
    (microsPerQuarter >>> 8) & 0xff,
    microsPerQuarter & 0xff
  );

  const sorted = [...messages].sort(
    (a, b) => a.tick - b.tick || a.order - b.order
  );

  let prevTick = 0;
  for (const msg of sorted) {
    const delta = Math.max(0, msg.tick - prevTick);
    trackData.push(...writeVarLen(delta), ...msg.bytes);
    prevTick = msg.tick;
  }

  // End of Track meta event
  trackData.push(0x00, 0xff, 0x2f, 0x00);

  const fileBytes: number[] = [];
  // MThd header chunk
  fileBytes.push(0x4d, 0x54, 0x68, 0x64); // "MThd"
  writeUint32BE(fileBytes, 6);
  writeUint16BE(fileBytes, 0); // Format 0 (single track)
  writeUint16BE(fileBytes, 1); // 1 track
  writeUint16BE(fileBytes, TICKS_PER_QUARTER);

  // MTrk track chunk
  fileBytes.push(0x4d, 0x54, 0x72, 0x6b); // "MTrk"
  writeUint32BE(fileBytes, trackData.length);
  fileBytes.push(...trackData);

  return new Blob([new Uint8Array(fileBytes)], { type: "audio/midi" });
}

function secondsToTicks(seconds: number, bpm: number): number {
  const safeBpm = clamp(bpm || 120, 40, 240);
  const quarters = (Math.max(0, seconds) * safeBpm) / 60;
  return Math.round(quarters * TICKS_PER_QUARTER);
}

/**
 * Encodes melodic MusicEvents into a downloadable Standard MIDI File (SMF Format 0).
 */
export function encodeMelodyToMidi(
  events: MusicEvent[],
  bpm = 120,
  transposeSemitones = 0
): Blob {
  const messages: RawMidiMessage[] = [];
  for (const event of events) {
    const note = clamp(Math.round(event.midiNote + transposeSemitones), 0, 127);
    const velocity = clamp(Math.round(event.velocity * 127), 1, 127);
    const startTick = secondsToTicks(event.startTime, bpm);
    const endTick = Math.max(
      startTick + 1,
      secondsToTicks(event.startTime + event.duration, bpm)
    );

    messages.push({
      tick: startTick,
      order: 1,
      bytes: [0x90, note, velocity], // Channel 1 Note On
    });
    messages.push({
      tick: endTick,
      order: 0,
      bytes: [0x80, note, 0], // Channel 1 Note Off
    });
  }

  return buildSmfBlob(messages, bpm);
}

/**
 * Encodes PercussionEvents into a GM Channel 10 Standard MIDI File (SMF Format 0).
 */
export function encodePercussionToMidi(
  events: PercussionEvent[],
  bpm = 120
): Blob {
  const messages: RawMidiMessage[] = [];
  for (const event of events) {
    const note = PERCUSSION_GM_MIDI[event.category] ?? 39;
    const velocity = clamp(Math.round(event.intensity * 127), 1, 127);
    const startTick = secondsToTicks(event.startTime, bpm);
    const endTick = startTick + Math.round(TICKS_PER_QUARTER * 0.25);

    messages.push({
      tick: startTick,
      order: 1,
      bytes: [0x99, note, velocity], // Channel 10 Note On
    });
    messages.push({
      tick: endTick,
      order: 0,
      bytes: [0x89, note, 0], // Channel 10 Note Off
    });
  }

  return buildSmfBlob(messages, bpm);
}
