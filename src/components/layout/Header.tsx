"use client";

import React from "react";
import { Menu } from "lucide-react";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  onOpenMenu: () => void;
  rightSlot?: React.ReactNode;
}

export function Header({ title, subtitle, onOpenMenu, rightSlot }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-[#222228] bg-[#0a0a0b]/95 px-4 backdrop-blur-sm lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="rounded-md p-1.5 text-zinc-400 hover:bg-[#1a1a20] hover:text-zinc-100 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-zinc-100 lg:text-base">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden truncate text-xs text-zinc-500 sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </header>
  );
}
