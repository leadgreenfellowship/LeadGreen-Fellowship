import { ArrowRight, Check, Clock, Globe2, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LEADGREEN_PROGRAMS } from "@/lib/programs";

export const metadata: Metadata = {
  title: "Programs",
  description:
    "Unified hub for LeadGreen Fellowship Cohort V (12 weeks, purely English, ages 30 & under), Career Accelerator, Tech Future Academy, and Scholarship Accelerator.",
};

export default function ProgramsPage() {
  return (
    <div>
      {/* Header */}
      <section className="border-b border-[#0F4A42] bg-[#012722] text-[#F7F9F8]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <h1 className="type-display text-[#F7F9F8]">
              LeadGreen Fellowship &amp; Q1 Program Tracks
            </h1>
            <p className="mt-4 text-[18px] leading-[1.55] text-[#A3B8B4]">
              One unified Pan-African leadership ecosystem spanning our flagship
              12-week Cohort V fellowship and three specialized Q1 accelerators.
            </p>
          </div>
        </div>
      </section>

      {/* Program Matrix Table */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="overflow-x-auto rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full min-w-[680px] text-left text-[14px]">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)]">
              <tr>
                <th className="px-6 py-4">Program</th>
                <th className="px-6 py-4">Format &amp; Duration</th>
                <th className="px-6 py-4">Language</th>
                <th className="px-6 py-4">Eligibility</th>
                <th className="px-6 py-4">Tuition &amp; Certificate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {LEADGREEN_PROGRAMS.map((program) => (
                <tr key={program.id}>
                  <td className="px-6 py-4 font-semibold text-[var(--text-primary)]">
                    <a href={`#${program.slug}`} className="hover:underline">
                      {program.title}
                    </a>
                  </td>
                  <td className="tabular-metrics px-6 py-4 text-[var(--text-secondary)]">
                    {program.cadence}
                  </td>
                  <td className="px-6 py-4 text-[var(--text-primary)]">
                    {program.language}
                  </td>
                  <td className="px-6 py-4 text-[var(--text-secondary)]">
                    {program.eligibility}
                  </td>
                  <td className="px-6 py-4 text-[var(--text-secondary)]">
                    {program.tuitionModel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Track Cards */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="space-y-8">
          {LEADGREEN_PROGRAMS.map((program, idx) => {
            const isFlagship = idx === 0;
            return (
              <Card
                key={program.id}
                id={program.slug}
                tone={isFlagship ? "forest" : "surface"}
                padding="lg"
                className="scroll-mt-24"
              >
                <div className="grid gap-8 lg:grid-cols-12">
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge tone={isFlagship ? "lime" : "forest"}>
                        {program.status}
                      </Badge>
                      <span
                        className={`tabular-metrics text-[12px] font-medium ${
                          isFlagship
                            ? "text-[#A3B8B4]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {program.cadence}
                      </span>
                    </div>

                    <h2
                      className={`type-h2 ${
                        isFlagship
                          ? "text-[#F7F9F8]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {program.title}
                    </h2>

                    <p
                      className={`text-[15px] leading-relaxed ${
                        isFlagship
                          ? "text-[#A3B8B4]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {program.summary}
                    </p>

                    <div className="flex flex-wrap gap-4 pt-2 text-[13px]">
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          isFlagship
                            ? "text-[#F7F9F8]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        <Globe2 className="h-4 w-4" aria-hidden="true" />
                        {program.language}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          isFlagship
                            ? "text-[#F7F9F8]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        <Clock className="h-4 w-4" aria-hidden="true" />
                        {program.eligibility}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          isFlagship
                            ? "text-[#F7F9F8]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        {program.tuitionModel}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-5 flex flex-col justify-between gap-6 border-t border-current/15 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                    <ul className="space-y-3">
                      {program.outcomes.map((outcome) => (
                        <li
                          key={outcome}
                          className={`flex items-start gap-3 text-[14px] ${
                            isFlagship
                              ? "text-[#F7F9F8]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[#012722] text-[#D5FF7B] dark:bg-[#D5FF7B] dark:text-[#012722]">
                            <Check
                              className="h-3.5 w-3.5"
                              strokeWidth={2.75}
                              aria-hidden="true"
                            />
                          </span>
                          <span>{outcome}</span>
                        </li>
                      ))}
                    </ul>

                    <div>
                      <ButtonLink
                        href={program.ctaHref}
                        variant={isFlagship ? "lime" : "primary"}
                        pill
                      >
                        {program.ctaLabel}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </ButtonLink>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
