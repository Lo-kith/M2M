"use client";

import { create } from "zustand";
import type { AudioCaptureSettings } from "@/types/audio";
import type { RecordingItem } from "@/types/recording";
import type {
  AnalysisMode,
  MelodyAnalysisResult,
  MusicEvent,
  PercussionAnalysisResult,
  PercussionCategory,
  PercussionEvent,
  PitchAlgorithm,
} from "@/types/music";
import { DEFAULT_AUDIO_SETTINGS } from "@/config/audio-settings";
import {
  createManualMusicEvent,
  quantizeMusicEvents,
  quantizePercussionEvents,
  removeMusicEvent,
  sortMusicEvents,
  updateMusicEvent,
} from "@/lib/music/music-events";

interface HistorySnapshot {
  melodyEvents: MusicEvent[];
  percussionEvents: PercussionEvent[];
}

export interface StudioState {
  // Phase 1 Recording Studio
  recordings: RecordingItem[];
  activeRecordingId: string | null;
  volume: number;
  selectedDeviceId: string;
  audioSettings: AudioCaptureSettings;

  // Phase 2 Instrument Library
  selectedInstrumentId: string;
  sampledInstrumentIds: string[];
  useReferenceDsp: boolean;

  // Phase 3–6 Analysis & Conversion
  analysisMode: AnalysisMode;
  pitchAlgorithm: PitchAlgorithm;
  confidenceThreshold: number;
  silenceThreshold: number;
  minNoteDuration: number;
  onsetSensitivity: number;

  melodyAnalysis: MelodyAnalysisResult | null;
  percussionAnalysis: PercussionAnalysisResult | null;
  editedMelodyEvents: MusicEvent[];
  editedPercussionEvents: PercussionEvent[];

  // Editing controls & history
  transposeSemitones: number;
  playbackTempoRatio: number;
  loopPlayback: boolean;
  undoStack: HistorySnapshot[];
  redoStack: HistorySnapshot[];

  // Local project identity
  activeProjectId: string | null;
  activeProjectName: string;
}

const MAX_HISTORY = 30;

function pushHistory(state: StudioState): Pick<StudioState, "undoStack" | "redoStack"> {
  const snapshot: HistorySnapshot = {
    melodyEvents: state.editedMelodyEvents.map((e) => ({ ...e })),
    percussionEvents: state.editedPercussionEvents.map((e) => ({
      ...e,
      features: { ...e.features },
    })),
  };
  return {
    undoStack: [...state.undoStack.slice(-(MAX_HISTORY - 1)), snapshot],
    redoStack: [],
  };
}

export const useStudioStore = create<StudioState>()(() => ({
  recordings: [],
  activeRecordingId: null,
  volume: 0.85,
  selectedDeviceId: "",
  audioSettings: { ...DEFAULT_AUDIO_SETTINGS },

  selectedInstrumentId: "piano",
  sampledInstrumentIds: [],
  useReferenceDsp: true,

  analysisMode: "melody",
  pitchAlgorithm: "yin",
  confidenceThreshold: 0.58,
  silenceThreshold: 0.01,
  minNoteDuration: 0.08,
  onsetSensitivity: 1.0,

  melodyAnalysis: null,
  percussionAnalysis: null,
  editedMelodyEvents: [],
  editedPercussionEvents: [],

  transposeSemitones: 0,
  playbackTempoRatio: 1.0,
  loopPlayback: false,
  undoStack: [],
  redoStack: [],

  activeProjectId: null,
  activeProjectName: "Untitled Session",
}));

export const studioActions = {
  // ---- Recordings ----
  addRecording(recording: RecordingItem): void {
    useStudioStore.setState((state) => ({
      recordings: [recording, ...state.recordings],
      activeRecordingId: recording.id,
      activeProjectName: recording.name,
      activeProjectId: null,
      melodyAnalysis: null,
      percussionAnalysis: null,
      editedMelodyEvents: [],
      editedPercussionEvents: [],
      undoStack: [],
      redoStack: [],
      transposeSemitones: 0,
      playbackTempoRatio: 1.0,
    }));
  },

  setActiveRecording(id: string | null): void {
    useStudioStore.setState((state) =>
      state.activeRecordingId === id ? state : { activeRecordingId: id }
    );
  },

  renameRecording(id: string, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    useStudioStore.setState((state) => ({
      recordings: state.recordings.map((rec) =>
        rec.id === id ? { ...rec, name: trimmed } : rec
      ),
      activeProjectName:
        state.activeRecordingId === id ? trimmed : state.activeProjectName,
    }));
  },

  deleteRecording(id: string): void {
    useStudioStore.setState((state) => {
      const target = state.recordings.find((rec) => rec.id === id);
      if (target) {
        URL.revokeObjectURL(target.wavUrl);
      }
      const remaining = state.recordings.filter((rec) => rec.id !== id);
      const nextActive =
        state.activeRecordingId === id
          ? remaining.length > 0
            ? remaining[0].id
            : null
          : state.activeRecordingId;

      return {
        recordings: remaining,
        activeRecordingId: nextActive,
        ...(state.activeRecordingId === id
          ? {
              melodyAnalysis: null,
              percussionAnalysis: null,
              editedMelodyEvents: [],
              editedPercussionEvents: [],
              undoStack: [],
              redoStack: [],
            }
          : {}),
      };
    });
  },

  clearActiveRecording(): void {
    const activeId = useStudioStore.getState().activeRecordingId;
    if (!activeId) return;
    studioActions.deleteRecording(activeId);
  },

  // ---- Audio settings ----
  setVolume(volume: number): void {
    useStudioStore.setState({ volume: Math.min(1, Math.max(0, volume)) });
  },

  setSelectedDeviceId(deviceId: string): void {
    useStudioStore.setState({ selectedDeviceId: deviceId });
  },

  updateAudioSettings(partial: Partial<AudioCaptureSettings>): void {
    useStudioStore.setState((state) => ({
      audioSettings: { ...state.audioSettings, ...partial },
    }));
  },

  resetAudioSettings(): void {
    useStudioStore.setState({ audioSettings: { ...DEFAULT_AUDIO_SETTINGS } });
  },

  // ---- Instruments ----
  setSelectedInstrumentId(instrumentId: string): void {
    useStudioStore.setState({ selectedInstrumentId: instrumentId });
  },

  setSampledInstrumentIds(ids: string[]): void {
    useStudioStore.setState({ sampledInstrumentIds: ids });
  },

  setUseReferenceDsp(enabled: boolean): void {
    useStudioStore.setState({ useReferenceDsp: enabled });
  },

  // ---- Analysis config ----
  setAnalysisMode(mode: AnalysisMode): void {
    useStudioStore.setState((state) => {
      // Gently pick a matching default instrument category when switching mode
      const melodyIds = new Set(["piano", "guitar", "bansuri", "nadaswaram", "violin", "saxophone"]);
      const isCurrentMelody = melodyIds.has(state.selectedInstrumentId);
      const nextInstrumentId =
        mode === "melody" && !isCurrentMelody
          ? "piano"
          : mode === "percussion" && isCurrentMelody
          ? "drums"
          : state.selectedInstrumentId;
      return { analysisMode: mode, selectedInstrumentId: nextInstrumentId };
    });
  },

  setPitchAlgorithm(algorithm: PitchAlgorithm): void {
    useStudioStore.setState({ pitchAlgorithm: algorithm });
  },

  setConfidenceThreshold(value: number): void {
    useStudioStore.setState({ confidenceThreshold: Math.min(0.95, Math.max(0.2, value)) });
  },

  setSilenceThreshold(value: number): void {
    useStudioStore.setState({ silenceThreshold: Math.min(0.1, Math.max(0.002, value)) });
  },

  setMinNoteDuration(value: number): void {
    useStudioStore.setState({ minNoteDuration: Math.min(0.4, Math.max(0.04, value)) });
  },

  setOnsetSensitivity(value: number): void {
    useStudioStore.setState({ onsetSensitivity: Math.min(2.0, Math.max(0.5, value)) });
  },

  setMelodyAnalysis(result: MelodyAnalysisResult): void {
    useStudioStore.setState({
      melodyAnalysis: result,
      editedMelodyEvents: result.notes.map((n) => ({ ...n })),
      undoStack: [],
      redoStack: [],
      transposeSemitones: 0,
      playbackTempoRatio: 1.0,
    });
  },

  setPercussionAnalysis(result: PercussionAnalysisResult): void {
    useStudioStore.setState({
      percussionAnalysis: result,
      editedPercussionEvents: result.events.map((e) => ({
        ...e,
        features: { ...e.features },
      })),
      undoStack: [],
      redoStack: [],
      playbackTempoRatio: 1.0,
    });
  },

  // ---- Melody editing ----
  updateNote(
    id: string,
    patch: Partial<Pick<MusicEvent, "midiNote" | "startTime" | "duration" | "velocity">>
  ): void {
    useStudioStore.setState((state) => ({
      ...pushHistory(state),
      editedMelodyEvents: updateMusicEvent(state.editedMelodyEvents, id, patch),
    }));
  },

  deleteNote(id: string): void {
    useStudioStore.setState((state) => ({
      ...pushHistory(state),
      editedMelodyEvents: removeMusicEvent(state.editedMelodyEvents, id),
    }));
  },

  addNote(midiNote: number, startTime: number, duration = 0.35): void {
    useStudioStore.setState((state) => ({
      ...pushHistory(state),
      editedMelodyEvents: sortMusicEvents([
        ...state.editedMelodyEvents,
        createManualMusicEvent(midiNote, startTime, duration),
      ]),
    }));
  },

  quantizeMelody(division: 4 | 8 | 16 = 8): void {
    useStudioStore.setState((state) => {
      const bpm = state.melodyAnalysis?.tempo.bpm ?? 120;
      return {
        ...pushHistory(state),
        editedMelodyEvents: quantizeMusicEvents(state.editedMelodyEvents, bpm, division),
      };
    });
  },

  // ---- Percussion editing ----
  updatePercussionCategory(id: string, category: PercussionCategory): void {
    useStudioStore.setState((state) => ({
      ...pushHistory(state),
      editedPercussionEvents: state.editedPercussionEvents.map((ev) =>
        ev.id === id ? { ...ev, category } : ev
      ),
    }));
  },

  deletePercussionEvent(id: string): void {
    useStudioStore.setState((state) => ({
      ...pushHistory(state),
      editedPercussionEvents: state.editedPercussionEvents.filter((ev) => ev.id !== id),
    }));
  },

  addPercussionEvent(category: PercussionCategory, startTime: number): void {
    useStudioStore.setState((state) => {
      const newEvent: PercussionEvent = {
        id: `perc-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category,
        startTime: Math.max(0, startTime),
        duration: 0.15,
        intensity: 0.85,
        confidence: 1,
        features: {
          centroidHz: 0,
          lowEnergyRatio: 0,
          midEnergyRatio: 0,
          highEnergyRatio: 0,
          zeroCrossingRate: 0,
        },
      };
      return {
        ...pushHistory(state),
        editedPercussionEvents: [...state.editedPercussionEvents, newEvent].sort(
          (a, b) => a.startTime - b.startTime
        ),
      };
    });
  },

  quantizePercussion(division: 8 | 16 = 16): void {
    useStudioStore.setState((state) => {
      const bpm = state.percussionAnalysis?.tempo.bpm ?? 120;
      return {
        ...pushHistory(state),
        editedPercussionEvents: quantizePercussionEvents(
          state.editedPercussionEvents,
          bpm,
          division
        ),
      };
    });
  },

  // ---- Undo / Redo / Reset ----
  undo(): void {
    useStudioStore.setState((state) => {
      if (state.undoStack.length === 0) return state;
      const previous = state.undoStack[state.undoStack.length - 1];
      const currentSnapshot: HistorySnapshot = {
        melodyEvents: state.editedMelodyEvents,
        percussionEvents: state.editedPercussionEvents,
      };
      return {
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, currentSnapshot],
        editedMelodyEvents: previous.melodyEvents,
        editedPercussionEvents: previous.percussionEvents,
      };
    });
  },

  redo(): void {
    useStudioStore.setState((state) => {
      if (state.redoStack.length === 0) return state;
      const next = state.redoStack[state.redoStack.length - 1];
      const currentSnapshot: HistorySnapshot = {
        melodyEvents: state.editedMelodyEvents,
        percussionEvents: state.editedPercussionEvents,
      };
      return {
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, currentSnapshot],
        editedMelodyEvents: next.melodyEvents,
        editedPercussionEvents: next.percussionEvents,
      };
    });
  },

  resetEdits(): void {
    useStudioStore.setState((state) => ({
      ...pushHistory(state),
      editedMelodyEvents: state.melodyAnalysis
        ? state.melodyAnalysis.notes.map((n) => ({ ...n }))
        : [],
      editedPercussionEvents: state.percussionAnalysis
        ? state.percussionAnalysis.events.map((e) => ({
            ...e,
            features: { ...e.features },
          }))
        : [],
      transposeSemitones: 0,
      playbackTempoRatio: 1.0,
    }));
  },

  // ---- Playback params ----
  setTransposeSemitones(semitones: number): void {
    useStudioStore.setState({
      transposeSemitones: Math.min(24, Math.max(-24, Math.round(semitones))),
    });
  },

  setPlaybackTempoRatio(ratio: number): void {
    useStudioStore.setState({
      playbackTempoRatio: Math.min(2.0, Math.max(0.5, ratio)),
    });
  },

  setLoopPlayback(loop: boolean): void {
    useStudioStore.setState({ loopPlayback: loop });
  },

  // ---- Project loading ----
  loadSavedProject(payload: {
    id: string;
    name: string;
    recording: RecordingItem;
    mode: AnalysisMode;
    instrumentId: string;
    melodyEvents: MusicEvent[];
    percussionEvents: PercussionEvent[];
    transposeSemitones: number;
    playbackTempoRatio: number;
    tempoBpm: number;
  }): void {
    useStudioStore.setState((state) => {
      const existing = state.recordings.filter((r) => r.id !== payload.recording.id);
      return {
        recordings: [payload.recording, ...existing],
        activeRecordingId: payload.recording.id,
        activeProjectId: payload.id,
        activeProjectName: payload.name,
        analysisMode: payload.mode,
        selectedInstrumentId: payload.instrumentId,
        editedMelodyEvents: payload.melodyEvents,
        editedPercussionEvents: payload.percussionEvents,
        transposeSemitones: payload.transposeSemitones,
        playbackTempoRatio: payload.playbackTempoRatio,
        melodyAnalysis:
          payload.melodyEvents.length > 0
            ? {
                mode: "melody",
                algorithm: state.pitchAlgorithm,
                duration: payload.recording.duration,
                sampleRate: payload.recording.sampleRate,
                frames: [],
                notes: payload.melodyEvents,
                tempo: {
                  bpm: payload.tempoBpm,
                  confidence: 0.5,
                  beatIntervalSeconds: 60 / payload.tempoBpm,
                },
                analyzedAt: Date.now(),
              }
            : null,
        percussionAnalysis:
          payload.percussionEvents.length > 0
            ? {
                mode: "percussion",
                duration: payload.recording.duration,
                sampleRate: payload.recording.sampleRate,
                events: payload.percussionEvents,
                tempo: {
                  bpm: payload.tempoBpm,
                  confidence: 0.5,
                  beatIntervalSeconds: 60 / payload.tempoBpm,
                },
                analyzedAt: Date.now(),
              }
            : null,
        undoStack: [],
        redoStack: [],
      };
    });
  },

  setActiveProjectMeta(id: string, name: string): void {
    useStudioStore.setState({ activeProjectId: id, activeProjectName: name });
  },
};
