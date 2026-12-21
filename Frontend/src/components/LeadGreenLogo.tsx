import type { SVGProps } from "react";

interface RosetteProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * Authentic 8-petal geometric rosette mark for LeadGreen Fellowship.
 */
export function LeadGreenRosette({
  size = 28,
  className = "",
  ...props
}: RosetteProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <polygon points="194,42 260,85 197,185 131,87" />
      <polygon points="262,158 288,48 365,62 378,136" />
      <polygon points="64,142 141,134 167,249 52,221" />
      <polygon points="326,194 422,133 471,195 422,258" />
      <polygon points="40,312 91,251 190,312 92,378" />
      <polygon points="344,261 461,285 446,365 369,374" />
      <polygon points="253,419 313,320 378,421 320,469" />
      <polygon points="131,366 250,344 223,459 146,446" />
    </svg>
  );
}

interface LeadGreenLogoProps {
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
  showSubtext?: boolean;
  className?: string;
}

export function LeadGreenLogo({
  size = "md",
  inverted = false,
  showSubtext = true,
  className = "",
}: LeadGreenLogoProps) {
  const iconBox =
    size === "sm"
      ? "h-8 w-8 rounded-[8px]"
      : size === "lg"
        ? "h-12 w-12 rounded-[12px]"
        : "h-9 w-9 rounded-[10px]";

  const rosettePx = size === "sm" ? 20 : size === "lg" ? 30 : 22;

  const badgeTone = inverted
    ? "bg-[#D5FF7B] text-[#012722]"
    : "bg-[#012722] text-[#D5FF7B] dark:bg-[#D5FF7B] dark:text-[#012722]";

  const titleTone = inverted
    ? "text-[#F7F9F8]"
    : "text-[var(--text-primary)]";

  const subTone = inverted
    ? "text-[#A3B8B4]"
    : "text-[var(--text-secondary)]";

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <span
        className={`inline-flex items-center justify-center shrink-0 ${iconBox} ${badgeTone}`}
      >
        <LeadGreenRosette size={rosettePx} />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-bold tracking-[-0.025em] ${
            size === "lg" ? "text-xl" : size === "sm" ? "text-base" : "text-[17px]"
          } ${titleTone}`}
        >
          LeadGreen
        </span>
        {showSubtext ? (
          <span
            className={`mt-0.5 text-[10px] font-semibold tracking-[0.14em] uppercase ${subTone}`}
          >
            Fellowship
          </span>
        ) : null}
      </span>
    </span>
  );
}
