"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Trash2, Mic2, Clock, Pencil, FolderOpen } from "lucide-react";
import type { RecordingItem } from "@/types/recording";
import type { ProjectSummary } from "@/types/music";
import { useStudioStore, studioActions } from "@/store/studio-store";
import { downloadWavBlob } from "@/lib/audio/audio-export";
import { getOrCreateAudioContext } from "@/lib/audio/audio-context";
import {
  deleteProjectFromIndexedDb,
  listProjectSummariesFromIndexedDb,
  loadProjectFromIndexedDb,
} from "@/lib/storage/indexed-db";
import { formatDuration, formatFileSize, formatTimestamp } from "@/lib/utils/time";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export default function LibraryPage() {
  const router = useRouter();
  const { recordings } = useStudioStore();
  const [renameTarget, setRenameTarget] = useState<RecordingItem | null>(null);
  const [draftName, setDraftName] = useState("");
  const [savedProjects, setSavedProjects] = useState<ProjectSummary[]>([]);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listProjectSummariesFromIndexedDb()
      .then((items) => {
        if (active) setSavedProjects(items);
      })
      .catch(() => {
        if (active) setDbError("Could not read local IndexedDB storage.");
      });
    return () => {
      active = false;
    };
  }, []);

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

  const handleOpenSavedProject = async (projectId: string) => {
    setDbError(null);
    try {
      const record = await loadProjectFromIndexedDb(projectId);
      if (!record) return;

      const ctx = getOrCreateAudioContext();
      const arrayBuffer = await record.wavBlob.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      const wavUrl = URL.createObjectURL(record.wavBlob);

      studioActions.loadSavedProject({
        id: record.id,
        name: record.name,
        mode: record.mode,
        instrumentId: record.instrumentId,
        melodyEvents: record.melodyEvents,
        percussionEvents: record.percussionEvents,
        transposeSemitones: record.transposeSemitones,
        playbackTempoRatio: record.playbackTempoRatio,
        tempoBpm: record.tempoBpm,
        recording: {
          id: record.id,
          name: record.name,
          createdAt: record.createdAt,
          duration: audioBuffer.duration,
          sampleRate: audioBuffer.sampleRate,
          channels: audioBuffer.numberOfChannels,
          wavBlob: record.wavBlob,
          wavUrl,
          audioBuffer,
          sizeBytes: record.wavBlob.size,
        },
      });
      router.push("/studio");
    } catch {
      setDbError("Failed to open saved project from local storage.");
    }
  };

  const handleDeleteSavedProject = async (projectId: string) => {
    try {
      await deleteProjectFromIndexedDb(projectId);
      setSavedProjects((prev) => prev.filter((item) => item.id !== projectId));
    } catch {
      setDbError("Failed to delete project from local storage.");
    }
  };

  return (
    <MainLayout
      title="My Library"
      subtitle="Saved IndexedDB projects and active session takes"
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
      <div className="space-y-8">
        {dbError && (
          <Card className="border-red-900/60 bg-[#1f1214] py-3 text-xs text-red-300">
            {dbError}
          </Card>
        )}

        {/* Saved IndexedDB Projects */}
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Saved Local Projects (IndexedDB)
          </h2>

          {savedProjects.length === 0 ? (
            <Card className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#2a2a33] bg-[#18181e] text-zinc-400">
                <FolderOpen className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-medium text-zinc-200">
                No saved projects yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-zinc-500">
                Analyze a recording in Studio and click Save Project to persist the audio
                and detected musical events locally in your browser.
              </p>
            </Card>
          ) : (
            <Card padded={false} className="overflow-hidden">
              <div className="divide-y divide-[#1f1f26]">
                {savedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {proj.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500">
                        <span className="capitalize text-[#e8a838]">{proj.mode}</span>
                        <span>{proj.instrumentId}</span>
                        <span>{proj.eventCount} events</span>
                        <span>{proj.tempoBpm} BPM</span>
                        <span>{formatDuration(proj.duration)}</span>
                        <span>{formatTimestamp(proj.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleOpenSavedProject(proj.id)}
                      >
                        Open Project
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => void handleDeleteSavedProject(proj.id)}
                        aria-label={`Delete project ${proj.name}`}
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
        </section>

        {/* Session Takes */}
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Current Session Takes
          </h2>

          {recordings.length === 0 ? (
            <Card className="py-8 text-center text-xs text-zinc-500">
              No recordings captured in this browser session yet.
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
        </section>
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
