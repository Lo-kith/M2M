export type AnalysisMode = "melody" | "percussion";

export type PitchAlgorithm = "yin" | "autocorrelation";

export type PercussionCategory = "kick" | "snare" | "hihat" | "bass" | "other";

export interface PitchFrame {
  time: number;
  frequency: number | null;
  midiFloat: number | null;
  midiNote: number | null;
  cents: number | null;
  confidence: number;
  rms: number;
  isSilent: boolean;
}

export interface MusicEvent {
  id: string;
  midiNote: number;
  noteName: string;
  frequency: number;
  startTime: number;
  duration: number;
  velocity: number; // 0..1
  confidence: number; // 0..1
}

export interface PercussionEvent {
  id: string;
  category: PercussionCategory;
  startTime: number;
  duration: number;
  intensity: number; // 0..1
  confidence: number; // 0..1
  features: {
    centroidHz: number;
    lowEnergyRatio: number;
    midEnergyRatio: number;
    highEnergyRatio: number;
    zeroCrossingRate: number;
  };
}

export interface TempoEstimate {
  bpm: number;
  confidence: number;
  beatIntervalSeconds: number;
}

export interface MelodyAnalysisResult {
  mode: "melody";
  algorithm: PitchAlgorithm;
  duration: number;
  sampleRate: number;
  frames: PitchFrame[];
  notes: MusicEvent[];
  tempo: TempoEstimate;
  analyzedAt: number;
}

export interface PercussionAnalysisResult {
  mode: "percussion";
  duration: number;
  sampleRate: number;
  events: PercussionEvent[];
  tempo: TempoEstimate;
  analyzedAt: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: number;
  createdAt: number;
  mode: AnalysisMode;
  instrumentId: string;
  duration: number;
  eventCount: number;
  tempoBpm: number;
}

export interface SavedProjectRecord extends ProjectSummary {
  sampleRate: number;
  wavBlob: Blob;
  melodyEvents: MusicEvent[];
  percussionEvents: PercussionEvent[];
  transposeSemitones: number;
  playbackTempoRatio: number;
}
