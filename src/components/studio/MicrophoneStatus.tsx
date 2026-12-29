"use client";

import React from "react";
import { Mic, MicOff, AlertCircle, Loader2 } from "lucide-react";
import type { MicrophonePermissionState } from "@/types/audio";

export interface MicrophoneStatusProps {
  permissionState: MicrophonePermissionState;
  isMicActive: boolean;
  errorMessage?: string | null;
}

const STATUS_CONFIG: Record<
  MicrophonePermissionState,
  { label: string; dotClass: string; textClass: string }
> = {
  idle: {
    label: "Mic ready on demand",
    dotClass: "bg-zinc-500",
    textClass: "text-zinc-400",
  },
  requesting: {
    label: "Requesting mic permission…",
    dotClass: "bg-[#e8a838]",
    textClass: "text-[#e8a838]",
  },
  granted: {
    label: "Mic access granted",
    dotClass: "bg-emerald-500",
    textClass: "text-emerald-400",
  },
  denied: {
    label: "Permission denied",
    dotClass: "bg-red-500",
    textClass: "text-red-400",
  },
  unavailable: {
    label: "No microphone detected",
    dotClass: "bg-red-500",
    textClass: "text-red-400",
  },
  unsupported: {
    label: "Unsupported browser",
    dotClass: "bg-amber-500",
    textClass: "text-amber-400",
  },
  error: {
    label: "Microphone error",
    dotClass: "bg-red-500",
    textClass: "text-red-400",
  },
};

export function MicrophoneStatus({
  permissionState,
  isMicActive,
  errorMessage,
}: MicrophoneStatusProps) {
  const cfg = STATUS_CONFIG[permissionState];
  const displayLabel =
    permissionState === "granted"
      ? isMicActive
        ? "Mic live"
        : "Mic access granted (standby)"
      : cfg.label;

  return (
    <div className="flex flex-col gap-2">
      <div className="inline-flex items-center gap-2 rounded-md border border-[#24242b] bg-[#141418] px-3 py-1.5 text-xs">
        {permissionState === "requesting" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#e8a838]" />
        ) : permissionState === "denied" ||
          permissionState === "unavailable" ||
          permissionState === "error" ? (
          <MicOff className="h-3.5 w-3.5 text-red-400" />
        ) : (
          <Mic
            className={`h-3.5 w-3.5 ${
              isMicActive ? "text-emerald-400" : "text-zinc-400"
            }`}
          />
        )}
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isMicActive ? "bg-emerald-400" : cfg.dotClass
          }`}
        />
        <span className={cfg.textClass}>{displayLabel}</span>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-900/60 bg-[#1f1214] px-3 py-2 text-xs text-red-300"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
