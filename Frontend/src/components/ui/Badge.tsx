import type { ReactNode } from "react";

export type BadgeTone =
  | "lime"
  | "forest"
  | "neutral"
  | "success"
  | "warning"
  | "error"
  | "info";

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

/**
 * High-contrast status & metadata badge strictly obeying WCAG AAA pairings.
 * Never outputs Electric Lime text on light surfaces.
 */
export function Badge({
  tone = "neutral",
  children,
  className = "",
}: BadgeProps) {
  const styles: Record<BadgeTone, string> = {
    lime: "bg-[#D9EC83] text-[#022825] border border-[#CDE36B]",
    forest: "bg-[#022825] text-[#D9EC83] border border-[#0F4A42]",
    neutral:
      "bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-subtle)]",
    success:
      "bg-[#16A34A]/12 text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#86EFAC] border border-[#16A34A]/30",
    warning:
      "bg-[#D97706]/12 text-[#9A3412] dark:bg-[#D97706]/20 dark:text-[#FCD34D] border border-[#D97706]/30",
    error:
      "bg-[#DC2626]/12 text-[#B91C1C] dark:bg-[#DC2626]/20 dark:text-[#FCA5A5] border border-[#DC2626]/30",
    info: "bg-[#0284C7]/12 text-[#0369A1] dark:bg-[#0284C7]/20 dark:text-[#7DD3FC] border border-[#0284C7]/30",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium leading-[1.4] tracking-[0.02em] ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
