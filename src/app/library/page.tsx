"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Download, Trash2, Mic2, Clock, Pencil } from "lucide-react";
import type { RecordingItem } from "@/types/recording";
import { useStudioStore, studioActions } from "@/store/studio-store";
import { downloadWavBlob } from "@/lib/audio/audio-export";
import { formatDuration, formatFileSize, formatTimestamp } from "@/lib/utils/time";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export default function LibraryPage() {
  const { recordings } = useStudioStore();
  const [renameTarget, setRenameTarget] = useState<RecordingItem | null>(null);
  const [draftName, setDraftName] = useState("");

  const openRenameModal = (item: RecordingItem) => {
    setRenameTarget(item);
    setDraftName(item.name);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !draftName.trim()) return;
    studioActions.renameRecording(renameTarget.id, draftName);
    setRenameTarget(null);
  };

  return (
    <MainLayout
      title="My Creations"
      subtitle="Session recordings available for playback and WAV export"
      headerRight={
        <Link
          href="/studio"
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#e8a838] px-3 text-xs font-medium text-[#0a0a0b] hover:bg-[#f0b44a]"
        >
          <Mic2 className="h-3.5 w-3.5" />
          <span>New Recording</span>
        </Link>
      }
    >
      <div className="space-y-4">
        {recordings.length === 0 ? (
          <Card className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#2a2a33] bg-[#18181e] text-zinc-400">
              <Mic2 className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-sm font-medium text-zinc-200">
              No recordings yet
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500">
              Takes recorded in the Studio are stored locally in browser memory during your
              session. Export recordings as WAV files to keep them permanently.
            </p>
            <Link
              href="/studio"
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-md bg-[#e8a838] px-4 text-xs font-medium text-[#0a0a0b] hover:bg-[#f0b44a]"
            >
              <Mic2 className="h-3.5 w-3.5" />
              <span>Open Studio</span>
            </Link>
          </Card>
        ) : (
          <Card padded={false} className="overflow-hidden">
            <div className="divide-y divide-[#1f1f26]">
              {recordings.map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {rec.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDuration(rec.duration)}
                      </span>
                      <span>{rec.sampleRate} Hz</span>
                      <span>Mono</span>
                      <span>{formatFileSize(rec.sizeBytes)}</span>
                      <span>{formatTimestamp(rec.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/studio"
                      onClick={() => studioActions.setActiveRecording(rec.id)}
                      className="inline-flex h-8 items-center rounded-md border border-[#2c2c35] bg-[#1a1a20] px-3 text-xs text-zinc-200 hover:bg-[#22222a]"
                    >
                      Open in Studio
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openRenameModal(rec)}
                      aria-label={`Rename ${rec.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => downloadWavBlob(rec.wavBlob, rec.name)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>WAV</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => studioActions.deleteRecording(rec.id)}
                      aria-label={`Delete ${rec.name}`}
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      <Modal
        open={Boolean(renameTarget)}
        title="Rename Recording"
        onClose={() => setRenameTarget(null)}
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Recording name"
            autoFocus
            className="w-full rounded-md border border-[#2c2c35] bg-[#0e0e11] px-3 py-2 text-sm text-zinc-100 focus:border-[#e8a838] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={!draftName.trim()}>
              Save Name
            </Button>
          </div>
        </form>
      </Modal>
    </MainLayout>
  );
}
