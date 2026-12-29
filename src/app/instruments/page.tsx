"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Info, Mic2 } from "lucide-react";
import { INSTRUMENTS, getInstrumentById } from "@/config/instruments";
import { useStudioStore, studioActions } from "@/store/studio-store";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card } from "@/components/ui/Card";
import { InstrumentCard } from "@/components/instruments/InstrumentCard";

type CategoryFilter = "all" | "melody" | "percussion";

export default function InstrumentsPage() {
  const { selectedInstrumentId, sampledInstrumentIds, useReferenceDsp } =
    useStudioStore();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");

  const selectedInstrument = getInstrumentById(selectedInstrumentId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return INSTRUMENTS.filter((inst) => {
      if (categoryFilter !== "all" && inst.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.description.toLowerCase().includes(q) ||
        inst.accentTag.toLowerCase().includes(q) ||
        (inst.origin ?? "").toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, search]);

  return (
    <MainLayout
      title="Instruments"
      subtitle="10 melody and percussion instruments with license transparency"
      headerRight={
        <Link
          href="/studio"
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#e8a838] px-3 text-xs font-medium text-[#0a0a0b] hover:bg-[#f0b44a]"
        >
          <Mic2 className="h-3.5 w-3.5" />
          <span>Back to Studio</span>
        </Link>
      }
    >
      <div className="space-y-6">
        <Card className="flex flex-col gap-3 bg-[#101014] sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#e8a838]" />
            <div className="space-y-1 text-xs leading-relaxed text-zinc-400">
              <p className="font-medium text-zinc-200">
                Strict Sample & Licensing Policy
              </p>
              <p>
                No proprietary or unverified audio files are bundled. Every instrument shows
                its exact status, recommended licensed source, and local folder. You can load
                your own WAV/MP3 samples immediately inside the browser, or enable the
                clearly labeled <strong className="text-zinc-200">DSP Ref</strong> oscillator
                fallback for melody/rhythm auditioning.
              </p>
            </div>
          </div>

          <label className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[#2a2a33] bg-[#15151a] px-3 py-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useReferenceDsp}
              onChange={(e) => studioActions.setUseReferenceDsp(e.target.checked)}
              className="accent-[#e8a838]"
            />
            <span>Allow DSP Ref Preview</span>
          </label>
        </Card>

        {/* Search & Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 rounded-md border border-[#26262e] bg-[#0f0f13] p-1">
            {(["all", "melody", "percussion"] as CategoryFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setCategoryFilter(tab)}
                className={`rounded px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  categoryFilter === tab
                    ? "bg-[#e8a838] text-[#0a0a0b]"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search instruments…"
              className="w-full rounded-md border border-[#26262e] bg-[#0f0f13] py-2 pr-3 pl-9 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#e8a838] focus:outline-none"
            />
          </div>
        </div>

        {/* Selected indicator */}
        {selectedInstrument && (
          <div className="flex items-center justify-between rounded-md border border-[#26262e] bg-[#121216] px-4 py-2.5 text-xs">
            <span className="text-zinc-400">
              Active Studio Instrument:{" "}
              <strong className="text-[#e8a838]">{selectedInstrument.name}</strong>{" "}
              ({selectedInstrument.category})
            </span>
            <Link href="/studio" className="text-zinc-200 hover:underline">
              Use in Studio →
            </Link>
          </div>
        )}

        {filtered.length === 0 ? (
          <Card className="py-10 text-center text-xs text-zinc-500">
            No instruments matched &ldquo;{search}&rdquo;.
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((instrument) => (
              <InstrumentCard
                key={instrument.id}
                instrument={instrument}
                selected={instrument.id === selectedInstrumentId}
                hasLocalSamples={sampledInstrumentIds.includes(instrument.id)}
                useReferenceDsp={useReferenceDsp}
                onSelect={(id) => studioActions.setSelectedInstrumentId(id)}
              />
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
