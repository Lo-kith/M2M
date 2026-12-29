"use client";

import { useSyncExternalStore } from "react";
import type { AudioCaptureSettings } from "@/types/audio";
import type { RecordingItem } from "@/types/recording";
import { DEFAULT_AUDIO_SETTINGS } from "@/config/audio-settings";

interface StudioStoreState {
  recordings: RecordingItem[];
  activeRecordingId: string | null;
  volume: number;
  selectedDeviceId: string;
  audioSettings: AudioCaptureSettings;
}

const initialState: StudioStoreState = {
  recordings: [],
  activeRecordingId: null,
  volume: 0.85,
  selectedDeviceId: "",
  audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
};

let state: StudioStoreState = initialState;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): StudioStoreState {
  return state;
}

export const studioActions = {
  addRecording(recording: RecordingItem): void {
    state = {
      ...state,
      recordings: [recording, ...state.recordings],
      activeRecordingId: recording.id,
    };
    emit();
  },

  setActiveRecording(id: string | null): void {
    if (state.activeRecordingId === id) return;
    state = { ...state, activeRecordingId: id };
    emit();
  },

  renameRecording(id: string, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    state = {
      ...state,
      recordings: state.recordings.map((rec) =>
        rec.id === id ? { ...rec, name: trimmed } : rec
      ),
    };
    emit();
  },

  deleteRecording(id: string): void {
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

    state = {
      ...state,
      recordings: remaining,
      activeRecordingId: nextActive,
    };
    emit();
  },

  clearActiveRecording(): void {
    if (!state.activeRecordingId) return;
    studioActions.deleteRecording(state.activeRecordingId);
  },

  setVolume(volume: number): void {
    const clamped = Math.min(1, Math.max(0, volume));
    state = { ...state, volume: clamped };
    emit();
  },

  setSelectedDeviceId(deviceId: string): void {
    state = { ...state, selectedDeviceId: deviceId };
    emit();
  },

  updateAudioSettings(partial: Partial<AudioCaptureSettings>): void {
    state = {
      ...state,
      audioSettings: {
        ...state.audioSettings,
        ...partial,
      },
    };
    emit();
  },

  resetAudioSettings(): void {
    state = {
      ...state,
      audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
    };
    emit();
  },
};

export function useStudioStore(): StudioStoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
