"use client";

import React from "react";
import Link from "next/link";
import { Settings, Info } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { RecordingPanel } from "@/components/studio/RecordingPanel";
import { Card } from "@/components/ui/Card";

export default function StudioPage() {
  return (
    <MainLayout
      title="Studio"
      subtitle="Phase 1 · Microphone capture, live waveform, playback, and WAV export"
      headerRight={
        <Link
          href="/settings"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#2a2a33] bg-[#16161b] px-3 text-xs text-zinc-300 transition-colors hover:bg-[#1f1f26] hover:text-zinc-100"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Audio Settings</span>
        </Link>
      }
    >
      <div className="space-y-6">
        <RecordingPanel />

        <Card className="flex items-start gap-3 bg-[#101014]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
          <div className="space-y-1 text-xs leading-relaxed text-zinc-400">
            <p className="font-medium text-zinc-300">Phase 1 Recording Engine</p>
            <p>
              Audio is captured directly as uncompressed mono PCM using an AudioWorklet
              (with ScriptProcessor fallback) and exported as a standard RIFF WAV file at
              your device&apos;s native sample rate. Microphone tracks stop immediately when
              recording finishes or when you leave this screen.
            </p>
            <p className="text-zinc-500">
              Pitch detection (YIN), MIDI note segmentation, and instrument playback are
              scheduled for Phases 2–5.
            </p>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
