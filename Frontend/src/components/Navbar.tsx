"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LeadGreenLogo } from "./LeadGreenLogo";
import { useTheme } from "./ThemeProvider";
import { ButtonLink } from "./ui/Button";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/programs", label: "Programs" },
  { href: "/fellows", label: "Fellows" },
  { href: "/certificates", label: "Certificates" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center rounded-[10px] focus-visible:outline-2"
          onClick={() => setMobileOpen(false)}
        >
          <LeadGreenLogo size="sm" />
        </Link>

        {/* Compact 5-link desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1"
        >
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-[10px] px-3.5 py-2 text-[14px] font-medium transition-colors ${
                  active
                    ? "bg-[#012722] text-[#D5FF7B] dark:bg-[#05332D] dark:text-[#D5FF7B]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-transparent text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)] cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-[#D5FF7B]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[#012722]" aria-hidden="true" />
            )}
          </button>

          <ButtonLink href="/Apply.html" size="sm" pill>
            Apply
          </ButtonLink>
        </div>

        {/* Mobile controls */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-[#D5FF7B]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[#012722]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen ? (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 md:hidden">
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col gap-1.5"
          >
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-[10px] px-3.5 py-2.5 text-[15px] font-medium transition-colors ${
                    active
                      ? "bg-[#012722] text-[#D5FF7B] dark:bg-[#05332D] dark:text-[#D5FF7B]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-2">
              <ButtonLink
                href="/Apply.html"
                size="md"
                pill
                className="w-full"
              >
                Apply to Cohort V
              </ButtonLink>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
