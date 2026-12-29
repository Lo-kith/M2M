"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Mic2,
  Music2,
  FolderOpen,
  Settings,
  AudioWaveform,
  X,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "Studio", href: "/studio", icon: Mic2 },
  { label: "Instruments", href: "/instruments", icon: Music2 },
  { label: "My Creations", href: "/library", icon: FolderOpen },
  { label: "Settings", href: "/settings", icon: Settings },
];

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-[#222228] bg-[#0e0e11] transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#222228] px-4">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-2.5 text-zinc-100"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1c1c21] border border-[#2c2c35] text-[#e8a838]">
              <AudioWaveform className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              Mouth2Music
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-md p-1 text-zinc-400 hover:bg-[#1c1c21] hover:text-zinc-100 lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-[#1a1a20] text-zinc-100 font-medium border border-[#2a2a33]"
                    : "text-zinc-400 hover:bg-[#15151a] hover:text-zinc-200 border border-transparent"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-[#e8a838]" : "text-zinc-500"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#222228] px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>DSP Engine</span>
            <span className="rounded bg-[#1a1a20] border border-[#272730] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              Phase 1
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Local browser audio. Zero cloud AI.
          </p>
        </div>
      </aside>
    </>
  );
}
