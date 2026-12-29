"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import type { AudioCaptureSettings, WavBitDepth } from "@/types/audio";
import { useStudioStore, studioActions } from "@/store/studio-store";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="space-y-1">
        <p className="text-sm font-medium text-zinc-100">{label}</p>
        <p className="text-xs leading-relaxed text-zinc-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
          checked
            ? "border-[#e8a838] bg-[#e8a838]"
            : "border-[#32323c] bg-[#1c1c22]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
            checked
              ? "translate-x-4 bg-[#0a0a0b]"
              : "translate-x-0.5 bg-zinc-400"
          }`}
        />
      </button>
    </div>
  );
}

const FFT_OPTIONS: AudioCaptureSettings["fftSize"][] = [512, 1024, 2048, 4096];
const BIT_DEPTH_OPTIONS: WavBitDepth[] = [16, 24];

export default function SettingsPage() {
  const { audioSettings } = useStudioStore();

  return (
    <MainLayout
      title="Settings"
      subtitle="Microphone capture constraints and WAV export options"
      headerRight={
        <Button
          variant="ghost"
          size="sm"
          onClick={studioActions.resetAudioSettings}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Defaults</span>
        </Button>
      }
    >
      <div className="max-w-3xl space-y-6">
        <Card>
          <h2 className="text-sm font-semibold text-zinc-100">
            Microphone Processing
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            For humming, whistling, and pitch accuracy, keeping browser speech filters off
            usually preserves harmonics and natural dynamics better.
          </p>

          <div className="mt-2 divide-y divide-[#1f1f26]">
            <ToggleRow
              label="Echo Cancellation"
              description="Reduces speaker feedback when recording without headphones."
              checked={audioSettings.echoCancellation}
              onChange={(val) =>
                studioActions.updateAudioSettings({ echoCancellation: val })
              }
            />
            <ToggleRow
              label="Noise Suppression"
              description="Applies browser voice noise reduction. Can dampen sustained humming or whistling."
              checked={audioSettings.noiseSuppression}
              onChange={(val) =>
                studioActions.updateAudioSettings({ noiseSuppression: val })
              }
            />
            <ToggleRow
              label="Auto Gain Control"
              description="Automatically adjusts microphone gain. Off by default to preserve expressive volume."
              checked={audioSettings.autoGainControl}
              onChange={(val) =>
                studioActions.updateAudioSettings({ autoGainControl: val })
              }
            />
          </div>
        </Card>

        <Card className="space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Waveform & WAV Export
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Applied to new recordings captured in the Studio.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label
                htmlFor="wav-bit-depth"
                className="block text-xs font-medium text-zinc-300"
              >
                WAV Bit Depth
              </label>
              <select
                id="wav-bit-depth"
                value={audioSettings.wavBitDepth}
                onChange={(e) =>
                  studioActions.updateAudioSettings({
                    wavBitDepth: Number(e.target.value) as WavBitDepth,
                  })
                }
                className="w-full rounded-md border border-[#2c2c35] bg-[#16161b] px-3 py-2 text-sm text-zinc-100 focus:border-[#e8a838] focus:outline-none"
              >
                {BIT_DEPTH_OPTIONS.map((depth) => (
                  <option key={depth} value={depth}>
                    {depth}-bit PCM
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="fft-size"
                className="block text-xs font-medium text-zinc-300"
              >
                Analyser FFT Window
              </label>
              <select
                id="fft-size"
                value={audioSettings.fftSize}
                onChange={(e) =>
                  studioActions.updateAudioSettings({
                    fftSize: Number(e.target.value) as AudioCaptureSettings["fftSize"],
                  })
                }
                className="w-full rounded-md border border-[#2c2c35] bg-[#16161b] px-3 py-2 text-sm text-zinc-100 focus:border-[#e8a838] focus:outline-none"
              >
                {FFT_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size} samples
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
