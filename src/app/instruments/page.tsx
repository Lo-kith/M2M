"use client";

import React from "react";
import { Info } from "lucide-react";
import { INSTRUMENTS } from "@/config/instruments";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card } from "@/components/ui/Card";
import { InstrumentCard } from "@/components/instruments/InstrumentCard";

export default function InstrumentsPage() {
  const melodyInstruments = INSTRUMENTS.filter((i) => i.category === "melody");
  const percussionInstruments = INSTRUMENTS.filter(
    (i) => i.category === "percussion"
  );

  return (
    <MainLayout
      title="Instruments"
      subtitle="Sample status and planned instrument playback engines"
    >
      <div className="space-y-8">
        <Card className="flex items-start gap-3 bg-[#101014]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#e8a838]" />
          <div className="space-y-1 text-xs leading-relaxed text-zinc-400">
            <p className="font-medium text-zinc-200">
              Instrument samples are not configured in Phase 1
            </p>
            <p>
              Every instrument below is honestly marked as coming soon until properly
              licensed SoundFonts or authentic recordings are integrated in Phases 4 and 5.
              No placeholder synth tones are presented as authentic instruments.
            </p>
          </div>
        </Card>

        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Melody Instruments
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {melodyInstruments.map((instrument) => (
              <InstrumentCard key={instrument.id} instrument={instrument} />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Percussion Instruments
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {percussionInstruments.map((instrument) => (
              <InstrumentCard key={instrument.id} instrument={instrument} />
            ))}
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
