import React from "react";
import { Music2, Drum, Volume2 } from "lucide-react";
import type { InstrumentDefinition } from "@/types/instrument";
import { Card } from "@/components/ui/Card";

export interface InstrumentCardProps {
  instrument: InstrumentDefinition;
  compact?: boolean;
}

export function InstrumentCard({ instrument, compact = false }: InstrumentCardProps) {
  const isAvailable = instrument.availability === "available";
  const Icon = instrument.category === "percussion" ? Drum : Music2;

  return (
    <Card className="flex h-full flex-col justify-between gap-4 transition-colors hover:border-[#32323c]">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#2a2a33] bg-[#19191f] text-zinc-300">
            <Icon className="h-4 w-4" />
          </div>
          <span
            className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider border ${
              isAvailable
                ? "border-emerald-800/60 bg-emerald-950/50 text-emerald-400"
                : "border-[#2a2a33] bg-[#19191f] text-zinc-400"
            }`}
          >
            {isAvailable ? "Ready" : `Coming soon · ${instrument.targetPhase}`}
          </span>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-zinc-100">
              {instrument.name}
            </h3>
            {instrument.origin && !compact && (
              <span className="text-[11px] text-zinc-500">
                {instrument.origin}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            {instrument.description}
          </p>
        </div>
      </div>

      {!compact && (
        <div className="flex items-center justify-between gap-2 border-t border-[#1e1e24] pt-3">
          <span className="text-[11px] text-zinc-500">
            {instrument.sampleStatusNote}
          </span>
          <button
            type="button"
            disabled={!isAvailable}
            title={
              isAvailable
                ? `Preview ${instrument.name}`
                : `${instrument.name} samples are not configured yet`
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#2a2a33] bg-[#17171c] px-2.5 py-1 text-xs text-zinc-400 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>
        </div>
      )}
    </Card>
  );
}
