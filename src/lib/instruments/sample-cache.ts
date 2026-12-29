import type { PercussionCategory } from "@/types/music";
import { ensureAudioContextRunning, getOrCreateAudioContext } from "@/lib/audio/audio-context";

export interface LoadedSampleEntry {
  instrumentId: string;
  label: string;
  midiNote?: number; // for melodic instruments
  category?: PercussionCategory; // for percussion instruments
  buffer: AudioBuffer;
  fileName: string;
}

const sampleStore = new Map<string, LoadedSampleEntry[]>();

export function getLoadedSamples(instrumentId: string): LoadedSampleEntry[] {
  return sampleStore.get(instrumentId) ?? [];
}

export function hasLoadedSamples(instrumentId: string): boolean {
  const entries = sampleStore.get(instrumentId);
  return Boolean(entries && entries.length > 0);
}

export function getSampledInstrumentIds(): string[] {
  const ids: string[] = [];
  for (const [id, entries] of sampleStore.entries()) {
    if (entries.length > 0) ids.push(id);
  }
  return ids;
}

export function clearInstrumentSamples(instrumentId: string): void {
  sampleStore.delete(instrumentId);
}

export async function decodeAndStoreLocalSample(
  instrumentId: string,
  file: File,
  options: { midiNote?: number; category?: PercussionCategory; label?: string }
): Promise<LoadedSampleEntry> {
  const ctx = await ensureAudioContextRunning(getOrCreateAudioContext());
  const arrayBuffer = await file.arrayBuffer();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

  const entry: LoadedSampleEntry = {
    instrumentId,
    label: options.label ?? file.name.replace(/\.[^/.]+$/, ""),
    midiNote: options.midiNote,
    category: options.category,
    buffer: audioBuffer,
    fileName: file.name,
  };

  const existing = sampleStore.get(instrumentId) ?? [];
  const filtered = existing.filter((item) => {
    if (options.category) return item.category !== options.category;
    if (options.midiNote !== undefined) return item.midiNote !== options.midiNote;
    return true;
  });

  sampleStore.set(instrumentId, [...filtered, entry]);
  return entry;
}

export function findNearestMelodySample(
  instrumentId: string,
  targetMidi: number
): LoadedSampleEntry | null {
  const entries = sampleStore.get(instrumentId);
  if (!entries || entries.length === 0) return null;

  let best: LoadedSampleEntry | null = null;
  let bestDistance = Infinity;
  for (const entry of entries) {
    const rootMidi = entry.midiNote ?? 60;
    const distance = Math.abs(targetMidi - rootMidi);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = entry;
    }
  }
  return best;
}

export function findPercussionSample(
  instrumentId: string,
  category: PercussionCategory
): LoadedSampleEntry | null {
  const entries = sampleStore.get(instrumentId);
  if (!entries || entries.length === 0) return null;
  return (
    entries.find((entry) => entry.category === category) ??
    entries.find((entry) => entry.category === "other") ??
    entries[0] ??
    null
  );
}
