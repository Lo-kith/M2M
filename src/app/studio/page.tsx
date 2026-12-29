"use client";

import React from "react";
import Link from "next/link";
import { Settings } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { RecordingPanel } from "@/components/studio/RecordingPanel";
import { AnalysisStudioPanel } from "@/components/studio/AnalysisStudioPanel";

export default function StudioPage() {
  return (
    <MainLayout
      title="Studio"
      subtitle="Record, analyze pitch or rhythm, edit events, audition, and export"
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
        <AnalysisStudioPanel />
      </div>
    </MainLayout>
  );
}
