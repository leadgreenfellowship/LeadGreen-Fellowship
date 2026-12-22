"use client";

import {
  AlertCircle,
  ExternalLink,
  Globe2,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { fetchPublicAlumni, type AlumniRecord } from "@/lib/firebase";

const COHORT_OPTIONS = [
  "All Cohorts",
  "Cohort I",
  "Cohort II",
  "Cohort III",
  "Cohort IV",
  "Cohort V",
] as const;

export function FellowsDirectoryClient() {
  const [records, setRecords] = useState<AlumniRecord[]>([]);
  const [configured, setConfigured] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCohort, setSelectedCohort] = useState<string>("All Cohorts");

  // 250ms debounced search for responsive filtering across 537+ records
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchPublicAlumni();
    setConfigured(result.configured);
    setRecords(result.records);
    setError(result.error ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const filteredRecords = useMemo(() => {
    return records.filter((fellow) => {
      if (
        selectedCohort !== "All Cohorts" &&
        fellow.cohort !== selectedCohort
      ) {
        return false;
      }
      if (!debouncedQuery) return true;
      const haystack = [
        fellow.name,
        fellow.country ?? "",
        fellow.city ?? "",
        fellow.cohort,
        fellow.role ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(debouncedQuery);
    });
  }, [records, selectedCohort, debouncedQuery]);

  const distinctCountries = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.country) set.add(r.country);
    });
    return set.size;
  }, [records]);

  return (
    <div className="space-y-8">
      {/* Search & Cohort Filter Bar */}
      <Card padding="md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search fellow name, country, city, or climate focus..."
              aria-label="Search fellows directory"
              className="h-11 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {COHORT_OPTIONS.map((cohort) => {
              const active = selectedCohort === cohort;
              return (
                <button
                  key={cohort}
                  type="button"
                  onClick={() => setSelectedCohort(cohort)}
                  className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#022825] text-[#D9EC83] dark:bg-[#D9EC83] dark:text-[#022825]"
                      : "border border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cohort}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 text-[13px] text-[var(--text-secondary)]">
          <span className="tabular-metrics">
            {loading
              ? "Connecting to Firestore alumni registry..."
              : configured
                ? `Showing ${filteredRecords.length} of ${records.length} verified public fellows`
                : "Local preview mode — Firebase credentials not connected"}
          </span>
          {distinctCountries > 0 ? (
            <span className="tabular-metrics inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              {distinctCountries} countries in loaded directory
            </span>
          ) : null}
        </div>
      </Card>

      {/* Graceful Fallback when Firebase env vars are not set locally */}
      {!loading && !configured ? (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#022825] text-[#D9EC83]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-2">
              <h2 className="type-h3 text-[var(--text-primary)]">
                Connect Firebase to Load Live Alumni Records
              </h2>
              <p className="max-w-2xl text-[15px] leading-relaxed text-[var(--text-secondary)]">
                This directory queries the live{" "}
                <code className="tabular-metrics rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[13px] text-[var(--text-primary)]">
                  alumni
                </code>{" "}
                collection in{" "}
                <code className="tabular-metrics rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[13px] text-[var(--text-primary)]">
                  leadgreen-fellowship
                </code>{" "}
                with Firestore long-polling enabled for African 3G/4G networks.
                Copy{" "}
                <code className="tabular-metrics rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[13px] text-[var(--text-primary)]">
                  .env.local.example
                </code>{" "}
                to{" "}
                <code className="tabular-metrics rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[13px] text-[var(--text-primary)]">
                  .env.local
                </code>{" "}
                and supply{" "}
                <code className="tabular-metrics rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[13px] text-[var(--text-primary)]">
                  NEXT_PUBLIC_FIREBASE_*
                </code>{" "}
                keys to display all 537+ public fellow profiles.
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {/* Error State with Recovery Action */}
      {!loading && error ? (
        <Card padding="lg" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Unable to load the alumni directory right now
              </h2>
              <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                {error}
              </p>
            </div>
          </div>
          <Button variant="secondary" onClick={loadDirectory}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry Connection
          </Button>
        </Card>
      ) : null}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} padding="md" className="animate-pulse space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-[var(--border-subtle)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-[var(--border-subtle)]" />
                  <div className="h-3 w-1/3 rounded bg-[var(--border-subtle)]" />
                </div>
              </div>
              <div className="h-3 w-full rounded bg-[var(--border-subtle)]" />
              <div className="h-3 w-4/5 rounded bg-[var(--border-subtle)]" />
            </Card>
          ))}
        </div>
      ) : null}

      {/* Empty Search Result */}
      {!loading && configured && !error && filteredRecords.length === 0 ? (
        <Card padding="lg" className="text-center space-y-3">
          <h2 className="type-h3 text-[var(--text-primary)]">
            No fellows match your filter
          </h2>
          <p className="text-[14px] text-[var(--text-secondary)]">
            Try clearing your search query or switching back to All Cohorts.
          </p>
          <div className="pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setSearchInput("");
                setSelectedCohort("All Cohorts");
              }}
            >
              Reset Filters
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Fellows Grid */}
      {!loading && configured && !error && filteredRecords.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRecords.map((fellow) => (
            <Card
              key={fellow.id}
              padding="md"
              className="flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {fellow.photoURL ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={fellow.photoURL}
                        alt={fellow.name}
                        loading="lazy"
                        className="h-12 w-12 shrink-0 rounded-full border border-[var(--border-subtle)] object-cover"
                      />
                    ) : (
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#022825] text-[14px] font-bold text-[#D9EC83]">
                        {getInitials(fellow.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate text-[16px] font-semibold text-[var(--text-primary)]">
                        {fellow.name}
                      </h3>
                      <p className="truncate text-[13px] text-[var(--text-secondary)]">
                        {[fellow.city, fellow.country]
                          .filter(Boolean)
                          .join(", ") || "Pan-African Fellow"}
                      </p>
                    </div>
                  </div>
                  <Badge tone="forest" className="shrink-0">
                    {fellow.cohort}
                  </Badge>
                </div>

                {fellow.role ? (
                  <p className="text-[13px] font-medium text-[var(--text-primary)]">
                    {fellow.role}
                  </p>
                ) : null}

                {fellow.bio ? (
                  <p className="line-clamp-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                    {fellow.bio}
                  </p>
                ) : null}
              </div>

              {fellow.linkedinUrl ? (
                <div className="border-t border-[var(--border-subtle)] pt-3">
                  <a
                    href={fellow.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)] hover:underline"
                  >
                    LinkedIn Profile
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
