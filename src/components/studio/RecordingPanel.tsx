"use client";

import React, { useCallback, useRef, useState } from "react";
import { Download, Trash2, Play, Clock } from "lucide-react";
import { useStudioStore, studioActions } from "@/store/studio-store";
import { useMicrophone } from "@/hooks/useMicrophone";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { usePitchDetection } from "@/hooks/usePitchDetection";
import { downloadWavBlob } from "@/lib/audio/audio-export";
import { formatDuration, formatFileSize, formatTimestamp } from "@/lib/utils/time";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { MicrophoneStatus } from "@/components/studio/MicrophoneStatus";
import { RecordingTimer } from "@/components/studio/RecordingTimer";
import { WaveformVisualizer } from "@/components/studio/WaveformVisualizer";
import { RecordingControls } from "@/components/studio/RecordingControls";
import { AudioPlayer, type AudioPlayerHandle } from "@/components/studio/AudioPlayer";
import { LivePitchMeter } from "@/components/studio/LivePitchMeter";

export function RecordingPanel() {
  const {
    recordings,
    activeRecordingId,
    volume,
    selectedDeviceId,
    audioSettings,
    pitchAlgorithm,
    silenceThreshold,
  } = useStudioStore();

  const microphone = useMicrophone();
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const playerRef = useRef<AudioPlayerHandle | null>(null);

  const activeRecording =
    recordings.find((item) => item.id === activeRecordingId) ?? null;

  const recorder = useAudioRecorder({
    acquireStream: microphone.acquire,
    releaseStream: microphone.release,
    onRecordingComplete: (recording) => {
      studioActions.addRecording(recording);
      setPlaybackProgress(0);
    },
    nextRecordingIndex: recordings.length + 1,
  });

  const handleStart = useCallback(() => {
    playerRef.current?.stop();
    microphone.clearError();
    void recorder.startRecording(audioSettings, selectedDeviceId || undefined);
  }, [audioSettings, microphone, recorder, selectedDeviceId]);

  const handleExportActive = useCallback(() => {
    if (!activeRecording) return;
    downloadWavBlob(activeRecording.wavBlob, activeRecording.name);
  }, [activeRecording]);

  const handleClearActive = useCallback(() => {
    playerRef.current?.stop();
    studioActions.clearActiveRecording();
    setPlaybackProgress(0);
  }, []);

  const handleWaveformSeek = useCallback((ratio: number) => {
    playerRef.current?.seekToRatio(ratio);
  }, []);

  const combinedError = microphone.errorMessage || recorder.errorMessage;
  const isRecordingOrPaused = recorder.recordingState !== "idle";
  const livePitch = usePitchDetection(
    recorder.analyserNode,
    recorder.recordingState === "recording",
    pitchAlgorithm,
    silenceThreshold
  );

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <MicrophoneStatus
              permissionState={microphone.permissionState}
              isMicActive={microphone.isActive}
              errorMessage={combinedError}
            />
            {microphone.devices.length > 1 && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="mic-device-select"
                  className="text-xs text-zinc-500"
                >
                  Input:
                </label>
                <select
                  id="mic-device-select"
                  value={selectedDeviceId}
                  onChange={(e) => studioActions.setSelectedDeviceId(e.target.value)}
                  disabled={isRecordingOrPaused}
                  className="rounded-md border border-[#2a2a33] bg-[#141418] px-2.5 py-1 text-xs text-zinc-200 focus:border-[#e8a838] focus:outline-none disabled:opacity-50"
                >
                  <option value="">Default microphone</option>
                  {microphone.devices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <RecordingTimer
            duration={
              isRecordingOrPaused
                ? recorder.duration
                : activeRecording?.duration ?? 0
            }
            recordingState={recorder.recordingState}
          />
        </div>

        <WaveformVisualizer
          analyserNode={recorder.analyserNode}
          recordingState={recorder.recordingState}
          activeRecording={activeRecording}
          playbackProgress={playbackProgress}
          onSeek={handleWaveformSeek}
        />

        <LivePitchMeter
          pitch={livePitch}
          active={recorder.recordingState === "recording"}
        />

        <RecordingControls
          recordingState={recorder.recordingState}
          hasActiveRecording={Boolean(activeRecording)}
          isBusy={microphone.permissionState === "requesting"}
          onStart={handleStart}
          onStop={recorder.stopRecording}
          onPause={recorder.pauseRecording}
          onResume={recorder.resumeRecording}
          onClear={handleClearActive}
          onExport={handleExportActive}
        />

        <AudioPlayer
          key={activeRecording?.id ?? "empty"}
          ref={playerRef}
          recording={activeRecording}
          volume={volume}
          disabled={isRecordingOrPaused}
          onVolumeChange={studioActions.setVolume}
          onProgressChange={setPlaybackProgress}
        />
      </Card>

      {/* Session takes list */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-zinc-100">Session Takes</h2>
            <p className="text-xs text-zinc-500">
              Recorded clips stay in browser memory during this session. Export WAV to keep a file permanently.
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500">
            {recordings.length} {recordings.length === 1 ? "take" : "takes"}
          </span>
        </div>

        {recordings.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#26262e] bg-[#0e0e11] px-4 py-8 text-center">
            <p className="text-xs text-zinc-400">
              No recordings yet. Hum, whistle, or beatbox into your microphone to create your first take.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#1f1f26] rounded-md border border-[#22222a] bg-[#0f0f13]">
            {recordings.map((rec) => {
              const isSelected = rec.id === activeRecordingId;
              return (
                <div
                  key={rec.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors ${
                    isSelected ? "bg-[#17171d]" : "hover:bg-[#141419]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      studioActions.setActiveRecording(rec.id);
                      setPlaybackProgress(0);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        isSelected
                          ? "border-[#e8a838]/50 bg-[#e8a838]/10 text-[#e8a838]"
                          : "border-[#2a2a33] bg-[#1a1a21] text-zinc-400"
                      }`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {rec.name}
                      </p>
                      <p className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(rec.duration)}
                        </span>
                        <span>{rec.sampleRate} Hz</span>
                        <span>{formatFileSize(rec.sizeBytes)}</span>
                        <span className="hidden sm:inline">
                          {formatTimestamp(rec.createdAt)}
                        </span>
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => downloadWavBlob(rec.wavBlob, rec.name)}
                      aria-label={`Export ${rec.name} as WAV`}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => studioActions.deleteRecording(rec.id)}
                      aria-label={`Delete ${rec.name}`}
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
