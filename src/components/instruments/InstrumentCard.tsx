"use client";

import React, { useRef, useState } from "react";
import {
  Music2,
  Drum,
  Play,
  Square,
  Check,
  Upload,
  Trash2,
  Loader2,
} from "lucide-react";
import type { InstrumentDefinition } from "@/types/instrument";
import type { PercussionCategory } from "@/types/music";
import { Card } from "@/components/ui/Card";
import {
  clearInstrumentSamples,
  decodeAndStoreLocalSample,
  getLoadedSamples,
  getSampledInstrumentIds,
} from "@/lib/instruments/sample-cache";
import {
  previewSingleMelodyNote,
  previewSinglePercussionHit,
} from "@/lib/instruments/instrument-player";
import { studioActions } from "@/store/studio-store";

export interface InstrumentCardProps {
  instrument: InstrumentDefinition;
  selected?: boolean;
  hasLocalSamples?: boolean;
  useReferenceDsp?: boolean;
  compact?: boolean;
  onSelect?: (instrumentId: string) => void;
}

export function InstrumentCard({
  instrument,
  selected = false,
  hasLocalSamples = false,
  useReferenceDsp = true,
  compact = false,
  onSelect,
}: InstrumentCardProps) {
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [loadedCount, setLoadedCount] = useState(
    () => getLoadedSamples(instrument.id).length
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  const isSampleAvailable = instrument.availability === "available" || hasLocalSamples || loadedCount > 0;
  const Icon = instrument.category === "percussion" ? Drum : Music2;

  const stopPreview = () => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setIsPreviewing(false);
  };

  const handlePreview = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPreviewing) {
      stopPreview();
      return;
    }

    setSampleError(null);
    setIsPreviewing(true);
    try {
      if (instrument.category === "melody") {
        await previewSingleMelodyNote(instrument.id, 60, 0.75, useReferenceDsp);
      } else {
        await previewSinglePercussionHit(instrument.id, "kick", 0.85, useReferenceDsp);
      }
      previewTimerRef.current = window.setTimeout(() => {
        setIsPreviewing(false);
      }, 480);
    } catch (err) {
      setSampleError(
        err instanceof Error ? err.message : "Could not play preview audio."
      );
      setIsPreviewing(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsLoadingSample(true);
    setSampleError(null);
    try {
      const options =
        instrument.category === "melody"
          ? { midiNote: 60, label: `${instrument.name} C4` }
          : { category: "kick" as PercussionCategory, label: `${instrument.name} Kick` };
      await decodeAndStoreLocalSample(instrument.id, file, options);
      const count = getLoadedSamples(instrument.id).length;
      setLoadedCount(count);
      studioActions.setSampledInstrumentIds(getSampledInstrumentIds());
    } catch {
      setSampleError("Failed to decode audio file. Use a valid WAV, MP3, or OGG file.");
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleClearSamples = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearInstrumentSamples(instrument.id);
    setLoadedCount(0);
    studioActions.setSampledInstrumentIds(getSampledInstrumentIds());
  };

  return (
    <Card
      onClick={() => onSelect?.(instrument.id)}
      className={`flex h-full flex-col justify-between gap-4 transition-colors ${
        onSelect ? "cursor-pointer" : ""
      } ${
        selected
          ? "border-[#e8a838] bg-[#161512]"
          : "hover:border-[#32323c]"
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                selected
                  ? "border-[#e8a838]/60 bg-[#e8a838]/15 text-[#e8a838]"
                  : "border-[#2a2a33] bg-[#19191f] text-zinc-300"
              }`}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                {instrument.name}
              </h3>
              <p className="text-[11px] text-zinc-500">
                {instrument.accentTag}
                {instrument.origin ? ` · ${instrument.origin}` : ""}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider border ${
              selected
                ? "border-[#e8a838]/60 bg-[#e8a838]/15 text-[#e8a838]"
                : isSampleAvailable
                ? "border-emerald-800/60 bg-emerald-950/50 text-emerald-400"
                : "border-[#2a2a33] bg-[#19191f] text-zinc-400"
            }`}
          >
            {selected && <Check className="h-2.5 w-2.5" />}
            {selected
              ? "Selected"
              : isSampleAvailable
              ? "Sample Loaded"
              : "No Samples"}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-zinc-400">
          {instrument.description}
        </p>

        {!compact && (
          <div className="space-y-1.5 rounded-md border border-[#1f1f26] bg-[#0e0e11] p-3 text-[11px] leading-relaxed">
            {!isSampleAvailable && instrument.unavailableReason && (
              <p className="text-zinc-400">{instrument.unavailableReason}</p>
            )}
            <p className="text-zinc-500">
              <span className="text-zinc-400">Source:</span> {instrument.source}
            </p>
            <p className="text-zinc-500">
              <span className="text-zinc-400">License:</span> {instrument.license}
            </p>
            <p className="text-zinc-500">
              <span className="text-zinc-400">Folder:</span>{" "}
              <code className="text-[10px] text-zinc-400">{instrument.assetDir}</code>
            </p>
          </div>
        )}

        {sampleError && (
          <p className="text-[11px] text-red-400">{sampleError}</p>
        )}
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1e1e24] pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePreview}
              disabled={!isSampleAvailable && !useReferenceDsp}
              title={
                isSampleAvailable
                  ? `Preview ${instrument.name} sample`
                  : useReferenceDsp
                  ? "Preview DSP reference tone (not a real instrument sample)"
                  : "No samples loaded"
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#2a2a33] bg-[#18181e] px-2.5 text-xs text-zinc-200 hover:bg-[#22222a] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isPreviewing ? (
                <Square className="h-3 w-3 fill-current text-[#e8a838]" />
              ) : (
                <Play className="h-3 w-3 fill-current" />
              )}
              <span>
                {isSampleAvailable ? "Preview Sample" : "DSP Ref"}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              disabled={isLoadingSample}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#2a2a33] bg-[#141418] px-2.5 text-xs text-zinc-300 hover:bg-[#1e1e25] cursor-pointer"
            >
              {isLoadingSample ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Upload className="h-3 w-3" />
              )}
              <span>{loadedCount > 0 ? "Replace WAV" : "Load Sample"}</span>
            </button>

            {loadedCount > 0 && (
              <button
                type="button"
                onClick={handleClearSamples}
                aria-label={`Remove local sample for ${instrument.name}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2a2a33] bg-[#141418] text-zinc-400 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>

          {onSelect && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(instrument.id);
              }}
              className={`inline-flex h-8 items-center rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                selected
                  ? "bg-[#e8a838] text-[#0a0a0b]"
                  : "border border-[#2c2c35] bg-[#1a1a20] text-zinc-200 hover:bg-[#24242c]"
              }`}
            >
              {selected ? "Active" : "Select"}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
