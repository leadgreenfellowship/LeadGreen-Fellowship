import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "surface" | "canvas" | "forest";
  padding?: "md" | "lg" | "none";
  children: ReactNode;
}

/**
 * Editorial Card locked to DESIGN.md:
 * 24px internal padding (default), 16px border radius, crisp 1px subtle border.
 */
export function Card({
  tone = "surface",
  padding = "md",
  className = "",
  children,
  ...props
}: CardProps) {
  const tones = {
    surface:
      "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]",
    canvas:
      "bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-subtle)]",
    forest: "bg-[#022825] text-[#F7F9F8] border border-[#0F4A42]",
  };

  const paddings = {
    none: "",
    md: "p-6",
    lg: "p-8",
  };

  return (
    <div
      className={`rounded-[16px] ${tones[tone]} ${paddings[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
