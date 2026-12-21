import {
  ArrowRight,
  Award,
  Check,
  Globe2,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { LeadGreenRosette } from "@/components/LeadGreenLogo";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  COHORT_V_FACTS,
  LEADGREEN_PROGRAMS,
  VERIFIED_IMPACT_METRICS,
} from "@/lib/programs";

const COHORT_V_SPEC_ROWS = [
  { label: "Duration", value: "12 Weeks · Online" },
  { label: "Instruction", value: "Purely English" },
  { label: "Eligibility", value: "Ages 30 & Under" },
  { label: "Core Tuition", value: "100% Free" },
  { label: "Fieldwork", value: "Required Team Project" },
  { label: "Credential", value: "Paid Verified Certificate" },
] as const;

const FELLOWSHIP_PILLARS = [
  {
    verb: "Learn",
    copy: "Twelve weeks of live online masterclasses, case studies, and Pan-African peer cohorts conducted purely in English.",
  },
  {
    verb: "Act",
    copy: "Every fellow collaborates on a required local climate team project tackling real environmental challenges on the ground.",
  },
  {
    verb: "Measure",
    copy: "Teams submit photographic evidence and outcome data reviewed by the LeadGreen Academic Secretariat.",
  },
  {
    verb: "Lead",
    copy: "Graduates unlock bilingual verified credentials and join 2,000 alumni across all 54 African countries.",
  },
] as const;

export default function HomePage() {
  const flagship = LEADGREEN_PROGRAMS[0];
  const companionPrograms = LEADGREEN_PROGRAMS.slice(1);

  return (
    <div>
      {/* Hero Band — Deep Forest Canvas */}
      <section className="relative overflow-hidden border-b border-[#0F4A42] bg-[#012722] text-[#F7F9F8]">
        {/* Subtle topographic contour lines */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 600"
          fill="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M-80 420 C 260 280, 560 560, 920 360 C 1180 215, 1340 290, 1540 160"
            stroke="#D5FF7B"
            strokeWidth="1.5"
          />
          <path
            d="M-100 500 C 300 340, 620 610, 980 410 C 1220 275, 1380 350, 1560 220"
            stroke="#D5FF7B"
            strokeWidth="1"
          />
          <path
            d="M-40 180 C 320 40, 640 280, 1020 120 C 1240 28, 1380 120, 1540 40"
            stroke="#A3B8B4"
            strokeWidth="1"
          />
        </svg>

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid items-start gap-12 lg:grid-cols-12">
            {/* Editorial Headline & Primary Actions */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge tone="lime">Cohort V · 12 Weeks</Badge>
                <span className="tabular-metrics text-[12px] font-medium text-[#A3B8B4]">
                  54 African Countries &middot; English Only
                </span>
              </div>

              <h1 className="type-display text-[#F7F9F8]">
                Building Africa&apos;s Next Generation of{" "}
                <span className="text-[#D5FF7B]">Climate Leaders</span> Acting
                Locally
              </h1>

              <p className="max-w-[62ch] text-[18px] leading-[1.55] text-[#A3B8B4]">
                LeadGreen Fellowship equips young Africans aged 30 and under
                with 12 weeks of free online climate training, a required
                collaborative community mission, and a verified continental
                credential upon completion.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <ButtonLink href="/Apply.html" variant="lime" size="lg" pill>
                  Apply for Cohort V
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink
                  href="/programs"
                  variant="secondary"
                  size="lg"
                  pill
                  className="border-[#0F4A42] text-[#F7F9F8] hover:bg-[#05332D]"
                >
                  Explore All Programs
                </ButtonLink>
              </div>
            </div>

            {/* Structured Cohort V Specification Ledger */}
            <div className="lg:col-span-5">
              <div className="rounded-[16px] border border-[#0F4A42] bg-[#05332D] p-6">
                <div className="flex items-center justify-between gap-4 border-b border-[#0F4A42] pb-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#012722] text-[#D5FF7B]">
                      <LeadGreenRosette size={20} />
                    </span>
                    <div>
                      <h2 className="text-[16px] font-semibold text-[#F7F9F8]">
                        {COHORT_V_FACTS.name}
                      </h2>
                      <p className="text-[12px] text-[#A3B8B4]">
                        Locked Program Architecture
                      </p>
                    </div>
                  </div>
                </div>

                <dl className="mt-4 divide-y divide-[#0F4A42]">
                  {COHORT_V_SPEC_ROWS.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-4 py-3 text-[14px]"
                    >
                      <dt className="text-[#A3B8B4]">{row.label}</dt>
                      <dd className="tabular-metrics text-right font-semibold text-[#F7F9F8]">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-[10px] border border-[#0F4A42] bg-[#012722] px-4 py-3 text-[13px] text-[#A3B8B4]">
                  <span>Already graduated? Verify your certificate.</span>
                  <Link
                    href="/certificates"
                    className="font-semibold text-[#D5FF7B] hover:text-[#E2FF9E]"
                  >
                    Verify
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Continental Impact Strip — Tabular Hairline Band */}
      <section
        aria-label="Verified Pan-African Impact"
        className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-[var(--border-subtle)]">
            {VERIFIED_IMPACT_METRICS.map((metric, idx) => (
              <div
                key={metric.label}
                className={idx > 0 ? "lg:pl-8" : undefined}
              >
                <p className="tabular-metrics text-[36px] font-bold leading-none tracking-[-0.03em] text-[var(--text-primary)]">
                  {metric.value}
                </p>
                <p className="mt-2 text-[15px] font-semibold text-[var(--text-primary)]">
                  {metric.label}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  {metric.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Multi-Program Architecture — Asymmetric Split */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="type-h1 text-[var(--text-primary)]">
              Four Programs Built for African Climate Action
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[var(--text-secondary)]">
              From our flagship 12-week fellowship to focused Q1 career, tech,
              and scholarship accelerators, every track converts ambition into
              verifiable community and professional outcomes.
            </p>
          </div>
          <ButtonLink href="/programs" variant="secondary" pill>
            Compare All Tracks
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Flagship Cohort V Spotlight */}
          <Card tone="forest" padding="lg" className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Badge tone="lime">{flagship.status}</Badge>
                <span className="tabular-metrics text-[12px] text-[#A3B8B4]">
                  {flagship.cadence}
                </span>
              </div>

              <h3 className="mt-6 type-h2 text-[#F7F9F8]">{flagship.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#A3B8B4]">
                {flagship.summary}
              </p>

              <ul className="mt-6 space-y-3">
                {flagship.outcomes.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-[14px] text-[#F7F9F8]"
                  >
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] bg-[#D5FF7B] text-[#012722]">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#0F4A42] pt-6">
              <ButtonLink href="/Apply.html" variant="lime" pill>
                Start Cohort V Application
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
              <Link
                href="/programs#cohort-v"
                className="text-[14px] font-medium text-[#D5FF7B] hover:text-[#E2FF9E]"
              >
                Full eligibility details
              </Link>
            </div>
          </Card>

          {/* Q1 Companion Tracks — Stacked Hairline List */}
          <div className="lg:col-span-6 divide-y divide-[var(--border-subtle)] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {companionPrograms.map((program) => (
              <div key={program.id} className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="type-h3 text-[var(--text-primary)]">
                    {program.title}
                  </h3>
                  <Badge tone="neutral">{program.language}</Badge>
                </div>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  {program.summary}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                  <span className="tabular-metrics text-[var(--text-secondary)]">
                    {program.cadence} &middot; {program.tuitionModel}
                  </span>
                  <Link
                    href={`/programs#${program.slug}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)] hover:underline"
                  >
                    Track details
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Learn. Act. Measure. Lead. — Horizontal Editorial Rhythm */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="type-h1 text-[var(--text-primary)]">
              Learn. Act. Measure. Lead.
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[var(--text-secondary)]">
              Every cohort follows a disciplined four-part operating model that
              turns online learning into documented local climate impact.
            </p>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {FELLOWSHIP_PILLARS.map((pillar) => (
              <div
                key={pillar.verb}
                className="border-t border-[var(--border-subtle)] pt-5"
              >
                <h3 className="type-h3 text-[var(--text-primary)]">
                  {pillar.verb}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  {pillar.copy}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Community & Credential Portals Bridge */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <Card padding="lg" className="flex flex-col justify-between gap-6">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#012722] text-[#D5FF7B]">
                <Users className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-5 type-h2 text-[var(--text-primary)]">
                Explore the Pan-African Fellows Directory
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                Browse verified LeadGreen alumni leading grassroots climate
                action across all 54 African countries, filtered by cohort and
                country.
              </p>
            </div>
            <div>
              <ButtonLink href="/fellows" variant="primary" pill>
                Open Fellows Directory
                <Globe2 className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
            </div>
          </Card>

          <Card padding="lg" className="flex flex-col justify-between gap-6">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#012722] text-[#D5FF7B]">
                <Award className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-5 type-h2 text-[var(--text-primary)]">
                Verify Bilingual Fellowship Credentials
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                Look up official LeadGreen certificates in English and French
                backed by live payment verification and instant webhook
                reconciliation.
              </p>
            </div>
            <div>
              <ButtonLink href="/certificates" variant="secondary" pill>
                Verify a Certificate
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
