import type { AudioCaptureSettings } from "@/types/audio";

export const DEFAULT_AUDIO_SETTINGS: AudioCaptureSettings = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  wavBitDepth: 16,
  fftSize: 2048,
};

export const MAX_RECORDING_DURATION_SECONDS = 300;
export const WORKLET_BUFFER_SIZE = 4096;
export const WAVEFORM_OVERVIEW_BARS = 180;
export const SILENCE_RMS_THRESHOLD = 0.008;
