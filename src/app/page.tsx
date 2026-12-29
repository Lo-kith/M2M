"use client";

import React from "react";
import Link from "next/link";
import {
  Mic2,
  AudioWaveform,
  ArrowRight,
  Clock,
  Sliders,
  Music2,
} from "lucide-react";
import { INSTRUMENTS } from "@/config/instruments";
import { useStudioStore, studioActions } from "@/store/studio-store";
import { formatDuration, formatFileSize, formatTimestamp } from "@/lib/utils/time";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card } from "@/components/ui/Card";
import { InstrumentCard } from "@/components/instruments/InstrumentCard";

const WORKFLOW_STEPS = [
  {
    icon: Mic2,
    title: "Capture mouth sounds",
    description:
      "Record humming, whistling, singing, or beatboxing directly in your browser at native sample rate.",
    status: "Ready · PCM Studio",
  },
  {
    icon: AudioWaveform,
    title: "Analyze pitch & rhythm",
    description:
      "Pure DSP algorithms (YIN, Autocorrelation, FFT, onset detection) extract notes, timing, and percussion hits.",
    status: "Ready · Web Worker",
  },
  {
    icon: Music2,
    title: "Edit, play & export",
    description:
      "Refine notes in the Piano Roll or Rhythm Timeline, switch instruments, save in IndexedDB, and export WAV/MIDI.",
    status: "Ready · Local First",
  },
];

export default function HomePage() {
  const { recordings } = useStudioStore();
  const recentRecordings = recordings.slice(0, 4);

  return (
    <MainLayout
      title="Home"
      subtitle="Browser-first DSP audio studio"
      headerRight={
        <Link
          href="/studio"
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#e8a838] px-3 text-xs font-medium text-[#0a0a0b] transition-colors hover:bg-[#f0b44a]"
        >
          <Mic2 className="h-3.5 w-3.5" />
          <span>Open Studio</span>
        </Link>
      }
    >
      <div className="space-y-8">
        {/* Hero */}
        <section className="rounded-xl border border-[#24242b] bg-[#111115] p-6 sm:p-8 lg:p-10">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#2a2a33] bg-[#18181e] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
              <Sliders className="h-3 w-3 text-[#e8a838]" />
              <span>Version 1 · Pure DSP · Zero AI APIs</span>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl lg:text-4xl">
                Make a sound with your mouth. Choose an instrument. Hear your music.
              </h2>
              <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
                Mouth2Music turns humming, whistling, and mouth percussion into musical
                performances using Web Audio and deterministic signal processing—all
                running locally in your browser.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/studio"
                className="inline-flex h-11 items-center gap-2 rounded-md bg-[#e8a838] px-5 text-sm font-medium text-[#0a0a0b] transition-colors hover:bg-[#f0b44a]"
              >
                <Mic2 className="h-4 w-4" />
                <span>Start Creating</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/instruments"
                className="inline-flex h-11 items-center gap-2 rounded-md border border-[#2c2c35] bg-[#1a1a20] px-5 text-sm font-medium text-zinc-200 transition-colors hover:bg-[#22222a]"
              >
                <span>View Instruments</span>
              </Link>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Signal Pipeline
          </h3>
          <div className="grid gap-4 md:grid-cols-3">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.title} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border border-[#2a2a33] bg-[#18181e] text-[#e8a838]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      {step.status}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-zinc-100">
                      {step.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {step.description}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Recent Recordings */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Recent Recordings
            </h3>
            <Link
              href="/library"
              className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              View all
            </Link>
          </div>

          {recentRecordings.length === 0 ? (
            <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-zinc-200">
                  No recordings in this session yet
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Recordings captured in the Studio will appear here for quick playback and WAV export.
                </p>
              </div>
              <Link
                href="/studio"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#2c2c35] bg-[#1a1a20] px-3.5 text-xs font-medium text-zinc-200 hover:bg-[#22222a]"
              >
                <Mic2 className="h-3.5 w-3.5" />
                <span>Go to Studio</span>
              </Link>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {recentRecordings.map((rec) => (
                <Link
                  key={rec.id}
                  href="/studio"
                  onClick={() => studioActions.setActiveRecording(rec.id)}
                  className="rounded-lg border border-[#24242b] bg-[#121216] p-4 transition-colors hover:border-[#343440]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {rec.name}
                    </p>
                    <span className="font-mono text-[11px] text-[#e8a838]">
                      Open
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(rec.duration)}
                    </span>
                    <span>{rec.sampleRate} Hz</span>
                    <span>{formatFileSize(rec.sizeBytes)}</span>
                    <span>{formatTimestamp(rec.createdAt)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Instruments Overview */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Instruments
            </h3>
            <Link
              href="/instruments"
              className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              Details
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INSTRUMENTS.map((instrument) => (
              <InstrumentCard
                key={instrument.id}
                instrument={instrument}
                compact
              />
            ))}
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
