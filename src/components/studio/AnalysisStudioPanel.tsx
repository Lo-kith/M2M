"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Drum,
  Music2,
  Play,
  Square,
  Repeat,
  Undo2,
  Redo2,
  RotateCcw,
  Download,
  Save,
  Loader2,
  Grid2X2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { INSTRUMENTS, getInstrumentById } from "@/config/instruments";
import { useStudioStore, studioActions } from "@/store/studio-store";
import { useAudioAnalyzer } from "@/hooks/useAudioAnalyzer";
import { useInstrumentPlayer } from "@/hooks/useInstrumentPlayer";
import {
  previewSingleMelodyNote,
  previewSinglePercussionHit,
} from "@/lib/instruments/instrument-player";
import { encodeMelodyToMidi, encodePercussionToMidi } from "@/lib/music/midi-converter";
import { downloadMidiBlob } from "@/lib/export/midi-export";
import { renderConvertedPerformanceToWav } from "@/lib/export/wav-renderer";
import { downloadWavBlob } from "@/lib/audio/audio-export";
import { saveProjectToIndexedDb } from "@/lib/storage/indexed-db";
import { formatDuration } from "@/lib/utils/time";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Slider } from "@/components/ui/Slider";
import { PianoRoll } from "@/components/editor/PianoRoll";
import { RhythmTimeline } from "@/components/editor/RhythmTimeline";
import type { PitchAlgorithm } from "@/types/music";

export function AnalysisStudioPanel() {
  const state = useStudioStore();
  const analyzer = useAudioAnalyzer();
  const player = useInstrumentPlayer();
  const [statusMessage, setStatusMessage] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [isExportingWav, setIsExportingWav] = useState(false);
  const [isSavingProject, setIsSavingProject] = useState(false);

  const activeRecording =
    state.recordings.find((r) => r.id === state.activeRecordingId) ?? null;
  const selectedInstrument = getInstrumentById(state.selectedInstrumentId);
  const hasLoadedSample = state.sampledInstrumentIds.includes(
    state.selectedInstrumentId
  );

  const filteredInstruments = INSTRUMENTS.filter(
    (inst) => inst.category === state.analysisMode
  );

  const currentEventsCount =
    state.analysisMode === "melody"
      ? state.editedMelodyEvents.length
      : state.editedPercussionEvents.length;

  const detectedBpm =
    state.analysisMode === "melody"
      ? state.melodyAnalysis?.tempo.bpm ?? 120
      : state.percussionAnalysis?.tempo.bpm ?? 120;

  const effectiveBpm = Math.round(detectedBpm * state.playbackTempoRatio);

  const handleAnalyze = useCallback(async () => {
    if (!activeRecording) return;
    setStatusMessage(null);
    player.stop();

    if (state.analysisMode === "melody") {
      const result = await analyzer.analyzeMelodyBuffer(activeRecording.audioBuffer, {
        algorithm: state.pitchAlgorithm,
        confidenceThreshold: state.confidenceThreshold,
        silenceThreshold: state.silenceThreshold,
        minNoteDuration: state.minNoteDuration,
      });
      if (result) {
        studioActions.setMelodyAnalysis(result);
        setStatusMessage({
          kind: "ok",
          text:
            result.notes.length > 0
              ? `Detected ${result.notes.length} notes (~${result.tempo.bpm} BPM) using ${result.algorithm.toUpperCase()}.`
              : "No clear pitched notes found. Try lowering confidence/silence threshold or humming closer to the mic.",
        });
      }
    } else {
      const result = await analyzer.analyzePercussionBuffer(
        activeRecording.audioBuffer,
        {
          sensitivity: state.onsetSensitivity,
          silenceThreshold: state.silenceThreshold,
        }
      );
      if (result) {
        studioActions.setPercussionAnalysis(result);
        setStatusMessage({
          kind: "ok",
          text:
            result.events.length > 0
              ? `Detected ${result.events.length} rhythmic hits (~${result.tempo.bpm} BPM).`
              : "No transients detected. Try increasing sensitivity or making crisper percussion sounds.",
        });
      }
    }
  }, [activeRecording, analyzer, player, state]);

  const handleTogglePlayConverted = useCallback(async () => {
    if (player.isPlaying) {
      player.stop();
      return;
    }
    if (currentEventsCount === 0) return;

    if (!hasLoadedSample && !state.useReferenceDsp) {
      setStatusMessage({
        kind: "error",
        text: "No real sample is loaded for this instrument. Load a local WAV sample or enable DSP Reference Preview.",
      });
      return;
    }

    await player.play({
      mode: state.analysisMode,
      instrumentId: state.selectedInstrumentId,
      melodyEvents: state.editedMelodyEvents,
      percussionEvents: state.editedPercussionEvents,
      tempoRatio: state.playbackTempoRatio,
      transposeSemitones: state.transposeSemitones,
      volume: state.volume,
      useReferenceDsp: state.useReferenceDsp,
      loop: state.loopPlayback,
    });
  }, [currentEventsCount, hasLoadedSample, player, state]);

  const handleExportMidi = useCallback(() => {
    if (currentEventsCount === 0) return;
    const baseName = `${state.activeProjectName}-${state.analysisMode}`;
    const blob =
      state.analysisMode === "melody"
        ? encodeMelodyToMidi(
            state.editedMelodyEvents,
            effectiveBpm,
            state.transposeSemitones
          )
        : encodePercussionToMidi(state.editedPercussionEvents, effectiveBpm);
    downloadMidiBlob(blob, baseName);
    setStatusMessage({ kind: "ok", text: "Exported Standard MIDI file (.mid)." });
  }, [currentEventsCount, effectiveBpm, state]);

  const handleExportConvertedWav = useCallback(async () => {
    if (currentEventsCount === 0) return;
    setIsExportingWav(true);
    setStatusMessage(null);
    try {
      const wavBlob = await renderConvertedPerformanceToWav({
        mode: state.analysisMode,
        instrumentId: state.selectedInstrumentId,
        melodyEvents: state.editedMelodyEvents,
        percussionEvents: state.editedPercussionEvents,
        tempoRatio: state.playbackTempoRatio,
        transposeSemitones: state.transposeSemitones,
        volume: state.volume,
        useReferenceDsp: state.useReferenceDsp,
        bitDepth: state.audioSettings.wavBitDepth,
      });
      const suffix = hasLoadedSample ? state.selectedInstrumentId : "dsp-ref";
      downloadWavBlob(wavBlob, `${state.activeProjectName}-${suffix}`);
      setStatusMessage({
        kind: "ok",
        text: hasLoadedSample
          ? `Exported converted WAV using loaded ${selectedInstrument?.name ?? "instrument"} sample.`
          : "Exported converted WAV using DSP Reference Tone (not a real instrument sample).",
      });
    } catch (err) {
      setStatusMessage({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to render WAV export.",
      });
    } finally {
      setIsExportingWav(false);
    }
  }, [
    currentEventsCount,
    hasLoadedSample,
    selectedInstrument,
    state,
  ]);

  const handleSaveProject = useCallback(async () => {
    if (!activeRecording) return;
    setIsSavingProject(true);
    setStatusMessage(null);
    try {
      const id = state.activeProjectId ?? activeRecording.id;
      const now = Date.now();
      await saveProjectToIndexedDb({
        id,
        name: state.activeProjectName || activeRecording.name,
        createdAt: activeRecording.createdAt,
        updatedAt: now,
        mode: state.analysisMode,
        instrumentId: state.selectedInstrumentId,
        duration: activeRecording.duration,
        sampleRate: activeRecording.sampleRate,
        eventCount: currentEventsCount,
        tempoBpm: effectiveBpm,
        wavBlob: activeRecording.wavBlob,
        melodyEvents: state.editedMelodyEvents,
        percussionEvents: state.editedPercussionEvents,
        transposeSemitones: state.transposeSemitones,
        playbackTempoRatio: state.playbackTempoRatio,
      });
      studioActions.setActiveProjectMeta(id, state.activeProjectName || activeRecording.name);
      setStatusMessage({
        kind: "ok",
        text: "Saved project locally in IndexedDB. Reopen it anytime from My Library.",
      });
    } catch (err) {
      setStatusMessage({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to save project locally.",
      });
    } finally {
      setIsSavingProject(false);
    }
  }, [activeRecording, currentEventsCount, effectiveBpm, state]);

  return (
    <Card className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Conversion Studio
          </h2>
          <p className="text-xs text-zinc-500">
            Analyze your recording with pure DSP, edit notes or rhythm, and audition or export.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-[#2a2a33] bg-[#0e0e11] p-1">
          <button
            type="button"
            onClick={() => {
              player.stop();
              studioActions.setAnalysisMode("melody");
            }}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              state.analysisMode === "melody"
                ? "bg-[#e8a838] text-[#0a0a0b]"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Music2 className="h-3.5 w-3.5" />
            <span>Melody Mode</span>
          </button>
          <button
            type="button"
            onClick={() => {
              player.stop();
              studioActions.setAnalysisMode("percussion");
            }}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              state.analysisMode === "percussion"
                ? "bg-[#e8a838] text-[#0a0a0b]"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Drum className="h-3.5 w-3.5" />
            <span>Beatbox Mode</span>
          </button>
        </div>
      </div>

      {/* DSP Analysis Bar */}
      <div className="grid gap-4 rounded-lg border border-[#22222a] bg-[#0f0f13] p-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.analysisMode === "melody" ? (
            <>
              <div className="space-y-1.5">
                <label className="block text-[11px] uppercase tracking-wider text-zinc-500">
                  Algorithm
                </label>
                <select
                  value={state.pitchAlgorithm}
                  onChange={(e) =>
                    studioActions.setPitchAlgorithm(e.target.value as PitchAlgorithm)
                  }
                  className="w-full rounded-md border border-[#2a2a33] bg-[#16161c] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-[#e8a838] focus:outline-none"
                >
                  <option value="yin">YIN Pitch Detection</option>
                  <option value="autocorrelation">Autocorrelation</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="uppercase tracking-wider text-zinc-500">
                    Confidence
                  </span>
                  <span className="font-mono text-zinc-300">
                    {Math.round(state.confidenceThreshold * 100)}%
                  </span>
                </div>
                <Slider
                  value={state.confidenceThreshold}
                  min={0.25}
                  max={0.9}
                  step={0.01}
                  onChange={studioActions.setConfidenceThreshold}
                  ariaLabel="Pitch confidence threshold"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="uppercase tracking-wider text-zinc-500">
                    Min Note
                  </span>
                  <span className="font-mono text-zinc-300">
                    {Math.round(state.minNoteDuration * 1000)} ms
                  </span>
                </div>
                <Slider
                  value={state.minNoteDuration}
                  min={0.04}
                  max={0.3}
                  step={0.01}
                  onChange={studioActions.setMinNoteDuration}
                  ariaLabel="Minimum note duration"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="uppercase tracking-wider text-zinc-500">
                    Onset Sensitivity
                  </span>
                  <span className="font-mono text-zinc-300">
                    {state.onsetSensitivity.toFixed(1)}×
                  </span>
                </div>
                <Slider
                  value={state.onsetSensitivity}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  onChange={studioActions.setOnsetSensitivity}
                  ariaLabel="Onset sensitivity"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="uppercase tracking-wider text-zinc-500">
                    Silence Gate
                  </span>
                  <span className="font-mono text-zinc-300">
                    {state.silenceThreshold.toFixed(3)}
                  </span>
                </div>
                <Slider
                  value={state.silenceThreshold}
                  min={0.002}
                  max={0.06}
                  step={0.002}
                  onChange={studioActions.setSilenceThreshold}
                  ariaLabel="Silence RMS threshold"
                />
              </div>
            </>
          )}
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={handleAnalyze}
          disabled={!activeRecording || analyzer.isAnalyzing}
        >
          {analyzer.isAnalyzing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Activity className="h-4 w-4" />
          )}
          <span>
            {analyzer.isAnalyzing
              ? "Analyzing…"
              : state.analysisMode === "melody"
              ? "Detect Melody"
              : "Detect Rhythm"}
          </span>
        </Button>
      </div>

      {/* Status feedback */}
      {(statusMessage || analyzer.error) && (
        <div
          className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
            statusMessage?.kind === "ok"
              ? "border-emerald-900/60 bg-emerald-950/30 text-emerald-300"
              : "border-red-900/60 bg-[#1f1214] text-red-300"
          }`}
        >
          {statusMessage?.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span>{analyzer.error ?? statusMessage?.text}</span>
        </div>
      )}

      {/* Instrument Strip */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-wider text-zinc-500">
              Output Instrument
            </span>
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                hasLoadedSample
                  ? "border-emerald-800/60 bg-emerald-950/40 text-emerald-400"
                  : "border-[#2c2c35] bg-[#16161c] text-zinc-400"
              }`}
            >
              {hasLoadedSample
                ? "Loaded local sample"
                : state.useReferenceDsp
                ? "DSP Reference Tone (preview only)"
                : "No samples loaded"}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={state.useReferenceDsp}
                onChange={(e) => studioActions.setUseReferenceDsp(e.target.checked)}
                className="accent-[#e8a838]"
              />
              <span>DSP Ref Fallback</span>
            </label>
            <Link
              href="/instruments"
              className="text-[#e8a838] hover:underline"
            >
              Manage samples
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {filteredInstruments.map((inst) => {
            const isSelected = inst.id === state.selectedInstrumentId;
            const loaded = state.sampledInstrumentIds.includes(inst.id);
            return (
              <button
                key={inst.id}
                type="button"
                onClick={() => studioActions.setSelectedInstrumentId(inst.id)}
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[#e8a838] bg-[#e8a838]/15 text-zinc-50 font-medium"
                    : "border-[#26262e] bg-[#141418] text-zinc-400 hover:text-zinc-200 hover:border-[#343440]"
                }`}
              >
                <span>{inst.name}</span>
                {loaded && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Transport & Edit Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#22222a] bg-[#0f0f13] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={player.isPlaying ? "primary" : "secondary"}
            size="md"
            onClick={handleTogglePlayConverted}
            disabled={currentEventsCount === 0}
          >
            {player.isPlaying ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>
              {player.isPlaying
                ? "Stop Converted"
                : `Play ${selectedInstrument?.name ?? "Converted"}`}
            </span>
          </Button>

          <Button
            variant={state.loopPlayback ? "primary" : "ghost"}
            size="icon"
            onClick={() => studioActions.setLoopPlayback(!state.loopPlayback)}
            aria-label="Toggle loop playback"
            title="Loop playback"
          >
            <Repeat className="h-4 w-4" />
          </Button>

          <span className="font-mono text-xs text-zinc-400 tabular-nums">
            {formatDuration(player.currentTime)} /{" "}
            {formatDuration(player.totalDuration)} · {effectiveBpm} BPM
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {state.analysisMode === "melody" && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-zinc-500">Transpose</span>
              <button
                type="button"
                onClick={() =>
                  studioActions.setTransposeSemitones(state.transposeSemitones - 1)
                }
                className="h-7 w-7 rounded border border-[#2a2a33] bg-[#16161c] text-zinc-300 hover:bg-[#22222b] cursor-pointer"
              >
                -
              </button>
              <span className="w-8 text-center font-mono text-zinc-200">
                {state.transposeSemitones > 0
                  ? `+${state.transposeSemitones}`
                  : state.transposeSemitones}
              </span>
              <button
                type="button"
                onClick={() =>
                  studioActions.setTransposeSemitones(state.transposeSemitones + 1)
                }
                className="h-7 w-7 rounded border border-[#2a2a33] bg-[#16161c] text-zinc-300 hover:bg-[#22222b] cursor-pointer"
              >
                +
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-500">Speed</span>
            <select
              value={state.playbackTempoRatio}
              onChange={(e) =>
                studioActions.setPlaybackTempoRatio(Number(e.target.value))
              }
              className="rounded border border-[#2a2a33] bg-[#16161c] px-2 py-1 font-mono text-xs text-zinc-200 focus:border-[#e8a838] focus:outline-none"
            >
              <option value={0.5}>0.5×</option>
              <option value={0.75}>0.75×</option>
              <option value={1}>1.0×</option>
              <option value={1.25}>1.25×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2.0×</option>
            </select>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              state.analysisMode === "melody"
                ? studioActions.quantizeMelody(8)
                : studioActions.quantizePercussion(16)
            }
            disabled={currentEventsCount === 0}
          >
            <Grid2X2 className="h-3.5 w-3.5" />
            <span>Quantize</span>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={studioActions.undo}
            disabled={state.undoStack.length === 0}
            aria-label="Undo edit"
            title="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={studioActions.redo}
            disabled={state.redoStack.length === 0}
            aria-label="Redo edit"
            title="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={studioActions.resetEdits}
            disabled={currentEventsCount === 0}
            aria-label="Reset edits"
            title="Reset to detected events"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Piano Roll OR Rhythm Timeline */}
      {state.analysisMode === "melody" ? (
        <PianoRoll
          events={state.editedMelodyEvents}
          duration={activeRecording?.duration ?? 4}
          playheadTime={player.currentTime * state.playbackTempoRatio}
          transposeSemitones={state.transposeSemitones}
          onUpdateNote={studioActions.updateNote}
          onDeleteNote={studioActions.deleteNote}
          onAddNote={(midi, startTime) => studioActions.addNote(midi, startTime)}
          onAuditionNote={(midi) => {
            void previewSingleMelodyNote(
              state.selectedInstrumentId,
              midi,
              state.volume,
              state.useReferenceDsp
            );
          }}
        />
      ) : (
        <RhythmTimeline
          events={state.editedPercussionEvents}
          duration={activeRecording?.duration ?? 4}
          instrumentId={state.selectedInstrumentId}
          playheadTime={player.currentTime * state.playbackTempoRatio}
          onUpdateCategory={studioActions.updatePercussionCategory}
          onDeleteEvent={studioActions.deletePercussionEvent}
          onAddEvent={studioActions.addPercussionEvent}
          onPadHit={(category) => {
            void previewSinglePercussionHit(
              state.selectedInstrumentId,
              category,
              state.volume,
              state.useReferenceDsp
            );
          }}
        />
      )}

      {/* Export & Save Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#22222a] pt-4">
        <p className="text-[11px] text-zinc-500">
          {currentEventsCount} {state.analysisMode === "melody" ? "notes" : "hits"} ready ·{" "}
          {state.analysisMode === "melody"
            ? "Double-click piano roll to add notes."
            : "Double-click lanes to add hits."}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleSaveProject}
            disabled={!activeRecording || isSavingProject}
          >
            {isSavingProject ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Project</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportMidi}
            disabled={currentEventsCount === 0}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export MIDI</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportConvertedWav}
            disabled={currentEventsCount === 0 || isExportingWav}
          >
            {isExportingWav ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Export Converted WAV</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}
