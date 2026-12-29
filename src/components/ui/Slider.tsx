"use client";

import React from "react";

export interface SliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
}

export function Slider({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  onChange,
  ariaLabel,
  disabled = false,
  className = "",
}: SliderProps) {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      style={{
        background: `linear-gradient(to right, #e8a838 0%, #e8a838 ${percent}%, #2a2a33 ${percent}%, #2a2a33 100%)`,
      }}
      className={`studio-slider h-1.5 w-full appearance-none rounded-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    />
  );
}
