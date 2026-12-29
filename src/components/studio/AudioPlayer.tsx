"use client";

import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Play, Pause, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { RecordingItem } from "@/types/recording";
import { ensureAudioContextRunning, getOrCreateAudioContext } from "@/lib/audio/audio-context";
import { formatDuration, formatFileSize } from "@/lib/utils/time";
import { Button } from "@/components/ui/Button";
import { Slider } from "@/components/ui/Slider";

export interface AudioPlayerHandle {
  seekToRatio: (ratio: number) => void;
  stop: () => void;
}

export interface AudioPlayerProps {
  ref?: React.Ref<AudioPlayerHandle>;
  recording: RecordingItem | null;
  volume: number;
  disabled?: boolean;
  onVolumeChange: (volume: number) => void;
  onProgressChange?: (ratio: number) => void;
}

export function AudioPlayer({
  ref,
  recording,
  volume,
  disabled = false,
  onVolumeChange,
  onProgressChange,
}: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const startContextTimeRef = useRef(0);
  const offsetRef = useRef(0);
  const lastNonZeroVolumeRef = useRef(volume > 0 ? volume : 0.85);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const stopPlaybackNode = useCallback(() => {
    stopRaf();
    if (sourceRef.current) {
      sourceRef.current.onended = null;
      try {
        sourceRef.current.stop();
      } catch {
        // Source may already be stopped
      }
      try {
        sourceRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceRef.current = null;
    }
    if (gainRef.current) {
      try {
        gainRef.current.disconnect();
      } catch {
        // Ignore
      }
      gainRef.current = null;
    }
  }, [stopRaf]);

  const stopAll = useCallback(() => {
    stopPlaybackNode();
    setIsPlaying(false);
  }, [stopPlaybackNode]);

  // Synchronize external gain node when volume or mute changes.
  useEffect(() => {
    if (volume > 0) {
      lastNonZeroVolumeRef.current = volume;
    }
    if (gainRef.current) {
      gainRef.current.gain.value = isMuted ? 0 : volume;
    }
  }, [isMuted, volume]);

  // Stop underlying Web Audio node if disabled externally.
  useEffect(() => {
    if (disabled) {
      stopPlaybackNode();
    }
  }, [disabled, stopPlaybackNode]);

  const startFromOffset = useCallback(
    async (offsetSeconds: number) => {
      if (!recording || disabled) return;
      stopPlaybackNode();

      const ctx = await ensureAudioContextRunning(getOrCreateAudioContext());
      const duration = recording.audioBuffer.duration;
      const clampedOffset = Math.min(Math.max(0, offsetSeconds), duration);

      const source = ctx.createBufferSource();
      source.buffer = recording.audioBuffer;

      const gain = ctx.createGain();
      gain.gain.value = isMuted ? 0 : volume;

      source.connect(gain);
      gain.connect(ctx.destination);

      sourceRef.current = source;
      gainRef.current = gain;
      startContextTimeRef.current = ctx.currentTime;
      offsetRef.current = clampedOffset;

      source.onended = () => {
        if (sourceRef.current !== source) return;
        stopRaf();
        sourceRef.current = null;
        gainRef.current = null;
        offsetRef.current = 0;
        setIsPlaying(false);
        setCurrentTime(0);
        onProgressChange?.(0);
      };

      setIsPlaying(true);
      source.start(0, clampedOffset);

      const tick = () => {
        if (!sourceRef.current) return;
        const elapsed = clampedOffset + (ctx.currentTime - startContextTimeRef.current);
        const clamped = Math.min(duration, Math.max(0, elapsed));
        setCurrentTime(clamped);
        onProgressChange?.(duration > 0 ? clamped / duration : 0);
        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    },
    [disabled, isMuted, onProgressChange, recording, stopPlaybackNode, stopRaf, volume]
  );

  const handleTogglePlay = useCallback(async () => {
    if (!recording || disabled) return;
    if (isPlaying) {
      const ctx = getOrCreateAudioContext();
      const elapsed = offsetRef.current + (ctx.currentTime - startContextTimeRef.current);
      const clamped = Math.min(recording.audioBuffer.duration, Math.max(0, elapsed));
      stopPlaybackNode();
      offsetRef.current = clamped;
      setCurrentTime(clamped);
      setIsPlaying(false);
      return;
    }

    await startFromOffset(offsetRef.current);
  }, [disabled, isPlaying, recording, startFromOffset, stopPlaybackNode]);

  const handleRestart = useCallback(async () => {
    if (!recording || disabled) return;
    offsetRef.current = 0;
    setCurrentTime(0);
    onProgressChange?.(0);
    await startFromOffset(0);
  }, [disabled, onProgressChange, recording, startFromOffset]);

  const handleSeekRatio = useCallback(
    async (ratio: number) => {
      if (!recording || disabled) return;
      const clampedRatio = Math.min(1, Math.max(0, ratio));
      const targetTime = clampedRatio * recording.audioBuffer.duration;
      offsetRef.current = targetTime;
      setCurrentTime(targetTime);
      onProgressChange?.(clampedRatio);
      if (isPlaying) {
        await startFromOffset(targetTime);
      }
    },
    [disabled, isPlaying, onProgressChange, recording, startFromOffset]
  );

  useImperativeHandle(
    ref,
    () => ({
      seekToRatio: (ratio: number) => {
        void handleSeekRatio(ratio);
      },
      stop: () => {
        stopAll();
      },
    }),
    [handleSeekRatio, stopAll]
  );

  const handleToggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      if (volume === 0) onVolumeChange(lastNonZeroVolumeRef.current);
    } else {
      setIsMuted(true);
    }
  };

  useEffect(() => {
    return () => {
      stopPlaybackNode();
    };
  }, [stopPlaybackNode]);

  const effectiveIsPlaying = !disabled && isPlaying;
  const duration = recording?.duration ?? 0;
  const progressRatio = duration > 0 ? currentTime / duration : 0;

  return (
    <div className="rounded-lg border border-[#24242b] bg-[#141418] p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Button
            variant={effectiveIsPlaying ? "primary" : "secondary"}
            size="icon"
            onClick={handleTogglePlay}
            disabled={!recording || disabled}
            aria-label={effectiveIsPlaying ? "Pause playback" : "Play recording"}
          >
            {effectiveIsPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleRestart}
            disabled={!recording || disabled}
            aria-label="Restart playback"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>

          <div className="ml-1 min-w-0">
            <p className="truncate text-sm font-medium text-zinc-100">
              {recording ? recording.name : "No recording loaded"}
            </p>
            <p className="font-mono text-[11px] text-zinc-500 tabular-nums">
              {recording
                ? `${formatDuration(currentTime)} / ${formatDuration(duration)} · ${formatFileSize(recording.sizeBytes)}`
                : "Record a sound to preview playback"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:w-44">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted || volume === 0 ? "Unmute" : "Mute"}
            className="rounded p-1 text-zinc-400 hover:bg-[#1e1e25] hover:text-zinc-100 transition-colors cursor-pointer"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <Slider
            value={isMuted ? 0 : volume}
            onChange={(val) => {
              if (isMuted && val > 0) setIsMuted(false);
              onVolumeChange(val);
            }}
            ariaLabel="Playback volume"
          />
          <span className="w-8 text-right font-mono text-[11px] text-zinc-400 tabular-nums">
            {Math.round((isMuted ? 0 : volume) * 100)}%
          </span>
        </div>
      </div>

      <div className="mt-3">
        <Slider
          value={progressRatio}
          min={0}
          max={1}
          step={0.001}
          onChange={handleSeekRatio}
          disabled={!recording || disabled}
          ariaLabel="Playback position"
        />
      </div>
    </div>
  );
}
