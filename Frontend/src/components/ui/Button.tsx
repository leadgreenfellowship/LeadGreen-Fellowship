import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant =
  | "primary"
  | "lime"
  | "secondary"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

interface SharedButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  className?: string;
  children?: ReactNode;
}

export interface ButtonProps
  extends SharedButtonProps,
    ButtonHTMLAttributes<HTMLButtonElement> {
  href?: undefined;
}

export interface ButtonLinkProps extends SharedButtonProps {
  href: string;
  target?: string;
  rel?: string;
  ariaLabel?: string;
}

function getButtonClasses({
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  className?: string;
}): string {
  const base =
    "inline-flex items-center justify-center gap-2 font-semibold transition-colors duration-150 select-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap";

  const radius = pill ? "rounded-full" : "rounded-[10px]";

  const sizes: Record<ButtonSize, string> = {
    sm: "h-9 px-3.5 text-[13px]",
    md: "h-11 px-5 text-[14px]",
    lg: "h-12 px-6 text-[15px]",
  };

  // Strict WCAG AAA contrast rules from DESIGN.md:
  // Light Primary: #012722 bg with #D5FF7B text -> hover #05332D
  // Dark Primary:  #D5FF7B bg with #012722 text -> hover #E2FF9E
  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-[#012722] text-[#D5FF7B] hover:bg-[#05332D] dark:bg-[#D5FF7B] dark:text-[#012722] dark:hover:bg-[#E2FF9E]",
    lime: "bg-[#D5FF7B] text-[#012722] hover:bg-[#E2FF9E] border border-[#B8E655]",
    secondary:
      "bg-transparent text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]",
    ghost:
      "bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-surface)]",
    danger: "bg-[#DC2626] text-white hover:bg-[#B91C1C]",
  };

  return `${base} ${radius} ${sizes[size]} ${variants[variant]} ${className}`;
}

export function Button({
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={getButtonClasses({ variant, size, pill, className })}
      {...rest}
    >
      {children}
    </button>
  );
}

const PORTAL_REWRITE_PATHS = new Set([
  "/apply",
  "/application-received",
  "/certificate-studio",
  "/certificate-success",
  "/certificate-payment",
  "/project-submission",
  "/scholarship-accelerator",
  "/scholarship-accelerator-success",
  "/contact",
  "/thank-you",
]);

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
  target,
  rel,
  ariaLabel,
  children,
}: ButtonLinkProps) {
  const classes = getButtonClasses({ variant, size, pill, className });
  const baseHref = href.split("?")[0].split("#")[0];
  if (
    PORTAL_REWRITE_PATHS.has(baseHref) ||
    href.endsWith(".html") ||
    href.startsWith("http") ||
    href.startsWith("mailto:")
  ) {
    return (
      <a
        href={href}
        target={target}
        rel={rel}
        aria-label={ariaLabel}
        className={classes}
      >
        {children}
      </a>
    );
  }
  return (
    <Link
      href={href}
      target={target}
      rel={rel}
      aria-label={ariaLabel}
      className={classes}
    >
      {children}
    </Link>
  );
}
