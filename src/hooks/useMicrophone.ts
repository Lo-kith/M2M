"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AudioCaptureSettings,
  AudioInputDeviceInfo,
  MicrophonePermissionState,
} from "@/types/audio";
import {
  listAudioInputDevices,
  mapMicrophoneError,
  requestMicrophoneStream,
  stopMediaStream,
} from "@/lib/audio/microphone";
import { isMicrophoneApiSupported, isSecureAudioContext } from "@/lib/utils/validation";

export interface UseMicrophoneReturn {
  permissionState: MicrophonePermissionState;
  errorMessage: string | null;
  devices: AudioInputDeviceInfo[];
  isActive: boolean;
  acquire: (settings: AudioCaptureSettings, deviceId?: string) => Promise<MediaStream | null>;
  release: () => void;
  refreshDevices: () => Promise<void>;
  clearError: () => void;
}

export function useMicrophone(): UseMicrophoneReturn {
  const [permissionState, setPermissionState] = useState<MicrophonePermissionState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devices, setDevices] = useState<AudioInputDeviceInfo[]>([]);
  const [isActive, setIsActive] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  const refreshDevices = useCallback(async () => {
    const inputDevices = await listAudioInputDevices();
    setDevices(inputDevices);
  }, []);

  const release = useCallback(() => {
    if (streamRef.current) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    }
    setIsActive(false);
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const acquire = useCallback(
    async (settings: AudioCaptureSettings, deviceId?: string): Promise<MediaStream | null> => {
      if (!isMicrophoneApiSupported()) {
        setPermissionState("unsupported");
        setErrorMessage("Your browser does not support microphone capture.");
        return null;
      }

      if (!isSecureAudioContext()) {
        setPermissionState("unsupported");
        setErrorMessage("Microphone access requires HTTPS or localhost.");
        return null;
      }

      // Release any previous stream before requesting a new one.
      release();

      setPermissionState("requesting");
      setErrorMessage(null);

      try {
        const stream = await requestMicrophoneStream(settings, deviceId || undefined);
        streamRef.current = stream;
        setPermissionState("granted");
        setIsActive(true);

        // Listen for unexpected disconnection (e.g., USB mic unplugged).
        for (const track of stream.getAudioTracks()) {
          track.addEventListener(
            "ended",
            () => {
              if (streamRef.current === stream) {
                streamRef.current = null;
                setIsActive(false);
              }
            },
            { once: true }
          );
        }

        await refreshDevices();
        return stream;
      } catch (err) {
        const mapped = mapMicrophoneError(err);
        setPermissionState(mapped.state);
        setErrorMessage(mapped.message);
        setIsActive(false);
        return null;
      }
    },
    [refreshDevices, release]
  );

  // Stop microphone tracks automatically on unmount.
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
      }
    };
  }, []);

  return {
    permissionState,
    errorMessage,
    devices,
    isActive,
    acquire,
    release,
    refreshDevices,
    clearError,
  };
}
