import React from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "record";
type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#e8a838] text-[#0a0a0b] hover:bg-[#f0b44a] active:bg-[#d8982a] border border-transparent font-medium",
  secondary:
    "bg-[#1c1c21] text-zinc-100 hover:bg-[#24242b] active:bg-[#19191e] border border-[#2c2c35]",
  ghost:
    "bg-transparent text-zinc-300 hover:text-zinc-100 hover:bg-[#1c1c21] border border-transparent",
  danger:
    "bg-[#251517] text-red-400 hover:bg-[#331b1e] border border-red-900/60",
  record:
    "bg-red-600 text-white hover:bg-red-500 active:bg-red-700 border border-red-500/40 font-medium",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-md gap-1.5",
  md: "h-9.5 px-4 text-sm rounded-md gap-2",
  lg: "h-11 px-5 text-sm rounded-md gap-2",
  icon: "h-9 w-9 rounded-md justify-center",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8a838]/60 disabled:opacity-40 disabled:pointer-events-none cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  );
}
