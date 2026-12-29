"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AnalysisMode, MusicEvent, PercussionEvent } from "@/types/music";
import {
  playInstrumentSequence,
  type PlaybackEngineMode,
} from "@/lib/instruments/instrument-player";

export interface UseInstrumentPlayerReturn {
  isPlaying: boolean;
  currentTime: number;
  totalDuration: number;
  lastEngineUsed: PlaybackEngineMode | null;
  play: (options: {
    mode: AnalysisMode;
    instrumentId: string;
    melodyEvents: MusicEvent[];
    percussionEvents: PercussionEvent[];
    tempoRatio: number;
    transposeSemitones: number;
    volume: number;
    useReferenceDsp: boolean;
    loop: boolean;
  }) => Promise<void>;
  stop: () => void;
}

export function useInstrumentPlayer(): UseInstrumentPlayerReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [lastEngineUsed, setLastEngineUsed] = useState<PlaybackEngineMode | null>(null);

  const stopRef = useRef<(() => void) | null>(null);
  const loopEnabledRef = useRef(false);
  const playFnRef = useRef<UseInstrumentPlayerReturn["play"] | null>(null);

  const stop = useCallback(() => {
    loopEnabledRef.current = false;
    if (stopRef.current) {
      stopRef.current();
      stopRef.current = null;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  const play = useCallback<UseInstrumentPlayerReturn["play"]>(
    async (options) => {
      if (stopRef.current) {
        stopRef.current();
        stopRef.current = null;
      }

      const eventCount =
        options.mode === "melody"
          ? options.melodyEvents.length
          : options.percussionEvents.length;
      if (eventCount === 0) return;

      loopEnabledRef.current = options.loop;

      const started = await playInstrumentSequence({
        mode: options.mode,
        instrumentId: options.instrumentId,
        melodyEvents: options.melodyEvents,
        percussionEvents: options.percussionEvents,
        tempoRatio: options.tempoRatio,
        transposeSemitones: options.transposeSemitones,
        volume: options.volume,
        useReferenceDsp: options.useReferenceDsp,
        onProgress: (curr, total) => {
          setCurrentTime(curr);
          setTotalDuration(total);
        },
        onComplete: () => {
          stopRef.current = null;
          if (loopEnabledRef.current && playFnRef.current) {
            void playFnRef.current(options);
          } else {
            setIsPlaying(false);
            setCurrentTime(0);
          }
        },
      });

      stopRef.current = started.handle.stop;
      setTotalDuration(started.duration);
      setLastEngineUsed(started.engineUsed);
      setIsPlaying(true);
    },
    []
  );

  useEffect(() => {
    playFnRef.current = play;
  }, [play]);

  useEffect(() => {
    return () => {
      loopEnabledRef.current = false;
      if (stopRef.current) {
        stopRef.current();
        stopRef.current = null;
      }
    };
  }, []);

  return {
    isPlaying,
    currentTime,
    totalDuration,
    lastEngineUsed,
    play,
    stop,
  };
}
