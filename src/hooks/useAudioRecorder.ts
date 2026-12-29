"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioCaptureSettings, RecordingState } from "@/types/audio";
import type { RecordingItem } from "@/types/recording";
import { MAX_RECORDING_DURATION_SECONDS } from "@/config/audio-settings";
import { PcmAudioRecorder } from "@/lib/audio/recorder";

export interface UseAudioRecorderOptions {
  acquireStream: (settings: AudioCaptureSettings, deviceId?: string) => Promise<MediaStream | null>;
  releaseStream: () => void;
  onRecordingComplete: (recording: RecordingItem) => void;
  nextRecordingIndex: number;
}

export interface UseAudioRecorderReturn {
  recordingState: RecordingState;
  duration: number;
  analyserNode: AnalyserNode | null;
  errorMessage: string | null;
  startRecording: (settings: AudioCaptureSettings, deviceId?: string) => Promise<void>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  stopRecording: () => void;
  cancelRecording: () => void;
}

export function useAudioRecorder({
  acquireStream,
  releaseStream,
  onRecordingComplete,
  nextRecordingIndex,
}: UseAudioRecorderOptions): UseAudioRecorderReturn {
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [duration, setDuration] = useState(0);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recorderRef = useRef<PcmAudioRecorder | null>(null);
  const settingsRef = useRef<AudioCaptureSettings | null>(null);
  const timerRef = useRef<number | null>(null);
  const stopRef = useRef<() => void>(() => {});

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      const recorder = recorderRef.current;
      if (!recorder) return;
      const recordedSeconds = recorder.getRecordedDuration();
      setDuration(recordedSeconds);

      if (recordedSeconds >= MAX_RECORDING_DURATION_SECONDS) {
        stopRef.current();
      }
    }, 80);
  }, [stopTimer]);

  const stopRecording = useCallback(() => {
    stopTimer();
    const recorder = recorderRef.current;
    const settings = settingsRef.current;
    recorderRef.current = null;

    setAnalyserNode(null);
    setRecordingState("idle");

    // Stop microphone tracks right when recording ends.
    releaseStream();

    if (!recorder || !settings) {
      setDuration(0);
      return;
    }

    const completed = recorder.stop(settings);
    setDuration(0);

    if (!completed || completed.duration < 0.05) {
      setErrorMessage("Recording was too short to save. Try recording for at least a moment.");
      return;
    }

    const wavUrl = URL.createObjectURL(completed.wavBlob);
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `rec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const recording: RecordingItem = {
      id,
      name: `Take ${nextRecordingIndex}`,
      createdAt: Date.now(),
      duration: completed.duration,
      sampleRate: completed.sampleRate,
      channels: completed.channels,
      wavBlob: completed.wavBlob,
      wavUrl,
      audioBuffer: completed.audioBuffer,
      sizeBytes: completed.wavBlob.size,
    };

    setErrorMessage(null);
    onRecordingComplete(recording);
  }, [nextRecordingIndex, onRecordingComplete, releaseStream, stopTimer]);

  useEffect(() => {
    stopRef.current = stopRecording;
  }, [stopRecording]);

  const startRecording = useCallback(
    async (settings: AudioCaptureSettings, deviceId?: string) => {
      setErrorMessage(null);
      const stream = await acquireStream(settings, deviceId);
      if (!stream) return;

      const recorder = new PcmAudioRecorder();
      try {
        await recorder.start(stream, settings);
      } catch (err) {
        releaseStream();
        const msg = err instanceof Error ? err.message : "Could not start audio recording.";
        setErrorMessage(msg);
        return;
      }

      recorderRef.current = recorder;
      settingsRef.current = settings;
      setAnalyserNode(recorder.getAnalyserNode());
      setDuration(0);
      setRecordingState("recording");
      startTimer();
    },
    [acquireStream, releaseStream, startTimer]
  );

  const pauseRecording = useCallback(() => {
    if (!recorderRef.current || recordingState !== "recording") return;
    recorderRef.current.pause();
    stopTimer();
    setDuration(recorderRef.current.getRecordedDuration());
    setRecordingState("paused");
  }, [recordingState, stopTimer]);

  const resumeRecording = useCallback(() => {
    if (!recorderRef.current || recordingState !== "paused") return;
    recorderRef.current.resume();
    setRecordingState("recording");
    startTimer();
  }, [recordingState, startTimer]);

  const cancelRecording = useCallback(() => {
    stopTimer();
    if (recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
    }
    releaseStream();
    setAnalyserNode(null);
    setDuration(0);
    setRecordingState("idle");
  }, [releaseStream, stopTimer]);

  // Clean up on unmount (e.g., user leaves Studio page).
  useEffect(() => {
    return () => {
      stopTimer();
      if (recorderRef.current) {
        recorderRef.current.cancel();
        recorderRef.current = null;
      }
      releaseStream();
    };
  }, [releaseStream, stopTimer]);

  return {
    recordingState,
    duration,
    analyserNode,
    errorMessage,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    cancelRecording,
  };
}
