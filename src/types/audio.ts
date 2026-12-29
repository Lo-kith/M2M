export type MicrophonePermissionState =
  | "idle"
  | "requesting"
  | "granted"
  | "denied"
  | "unavailable"
  | "unsupported"
  | "error";

export type RecordingState = "idle" | "recording" | "paused";

export type WavBitDepth = 16 | 24;

export interface AudioCaptureSettings {
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
  wavBitDepth: WavBitDepth;
  fftSize: 512 | 1024 | 2048 | 4096;
}

export interface AudioInputDeviceInfo {
  deviceId: string;
  label: string;
}

export interface WaveformPeak {
  min: number;
  max: number;
}
