import type { PercussionCategory } from "@/types/music";

export type InstrumentCategory = "melody" | "percussion";

export type InstrumentAvailability = "available" | "unavailable";

export interface InstrumentSampleAsset {
  note: string;
  midi: number;
  url: string;
  category?: PercussionCategory;
}

export interface InstrumentDefinition {
  id: string;
  name: string;
  category: InstrumentCategory;
  description: string;
  origin?: string;
  availability: InstrumentAvailability;
  unavailableReason?: string;
  source: string;
  license: string;
  attribution: string;
  midiRange?: { min: number; max: number };
  samples: InstrumentSampleAsset[];
  previewUrl?: string;
  /** GM SoundFont instrument id (FluidR3_GM) for optional user-supplied/offline packs */
  soundfontId?: string;
  /** Human-readable asset folder path under public/instruments/ */
  assetDir: string;
  /** Percussion pad labels when category === "percussion" */
  percussionMapping?: Record<PercussionCategory, string>;
  accentTag: string;
}
