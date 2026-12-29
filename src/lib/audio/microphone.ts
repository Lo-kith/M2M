import type {
  AudioCaptureSettings,
  AudioInputDeviceInfo,
  MicrophonePermissionState,
} from "@/types/audio";
import { isMicrophoneApiSupported, isSecureAudioContext } from "@/lib/utils/validation";

export interface MicrophoneErrorResult {
  state: MicrophonePermissionState;
  message: string;
}

export function mapMicrophoneError(error: unknown): MicrophoneErrorResult {
  if (!(error instanceof Error)) {
    return {
      state: "error",
      message: "Unable to access microphone due to an unexpected error.",
    };
  }

  switch (error.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return {
        state: "denied",
        message:
          "Microphone access was denied. Allow microphone permissions in your browser site settings and try again.",
      };
    case "NotFoundError":
    case "DevicesNotFoundError":
      return {
        state: "unavailable",
        message: "No microphone input device was found. Connect a microphone and try again.",
      };
    case "NotReadableError":
    case "TrackStartError":
      return {
        state: "error",
        message:
          "Your microphone is busy or unavailable. Close other apps using it and try again.",
      };
    case "OverconstrainedError":
      return {
        state: "unavailable",
        message:
          "The selected microphone does not match the requested audio settings.",
      };
    case "SecurityError":
      return {
        state: "unsupported",
        message: "Microphone access requires a secure context (HTTPS or localhost).",
      };
    default:
      return {
        state: "error",
        message: error.message || "Failed to initialize microphone input.",
      };
  }
}

export async function requestMicrophoneStream(
  settings: AudioCaptureSettings,
  deviceId?: string
): Promise<MediaStream> {
  if (!isMicrophoneApiSupported()) {
    const err = new Error("Your browser does not support microphone capture (getUserMedia).");
    err.name = "UnsupportedError";
    throw err;
  }

  if (!isSecureAudioContext()) {
    const err = new Error("Microphone capture requires HTTPS or localhost.");
    err.name = "SecurityError";
    throw err;
  }

  const audioConstraints: MediaTrackConstraints = {
    channelCount: { ideal: 1 },
    echoCancellation: settings.echoCancellation,
    noiseSuppression: settings.noiseSuppression,
    autoGainControl: settings.autoGainControl,
  };

  if (deviceId) {
    audioConstraints.deviceId = { exact: deviceId };
  }

  return navigator.mediaDevices.getUserMedia({
    audio: audioConstraints,
    video: false,
  });
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export async function listAudioInputDevices(): Promise<AudioInputDeviceInfo[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === "audioinput")
      .map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || `Microphone ${index + 1}`,
      }));
  } catch {
    return [];
  }
}
