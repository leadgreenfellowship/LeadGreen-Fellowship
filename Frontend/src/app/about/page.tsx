import { ArrowRight, Compass, Globe2, Scale, Sprout } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { VERIFIED_IMPACT_METRICS } from "@/lib/programs";

export const metadata: Metadata = {
  title: "About",
  description:
    "Mission, vision, and the Pan-African climate leadership model powering 2,000 LeadGreen fellows across 54 African countries.",
};

const PRINCIPLES = [
  {
    icon: Globe2,
    title: "Built for All 54 African Countries",
    body: "Climate resilience cannot be designed from outside the communities living it. Every LeadGreen cohort brings together fellows from West, East, North, Central, and Southern Africa to share grounded solutions.",
  },
  {
    icon: Sprout,
    title: "Practical Action Over Passive Theory",
    body: "Lectures alone do not reduce emissions or protect watersheds. Every fellow commits to a required collaborative community project that produces verifiable local evidence.",
  },
  {
    icon: Scale,
    title: "Accessible Core Training, Transparent Credentials",
    body: "Core fellowship training is 100% free so financial barriers never lock out dedicated youth leaders aged 30 and under. Official verified lifetime certificates are paid at completion to sustain verification infrastructure.",
  },
  {
    icon: Compass,
    title: "Measured, Auditable Outcomes",
    body: "From mission photo verification to bilingual certificate registries, LeadGreen treats climate education with institutional rigor so fellows can present credible proof of work globally.",
  },
] as const;

export default function AboutPage() {
  return (
    <div>
      {/* Editorial Header */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <h1 className="type-display text-[var(--text-primary)]">
              Advancing Youth-Led Climate Leadership Across Africa
            </h1>
            <p className="mt-5 text-[18px] leading-[1.55] text-[var(--text-secondary)]">
              LeadGreen Fellowship exists to close the gap between climate
              awareness and measurable community execution. Across four
              completed cohorts, we have trained 2,000 fellows from 54 African
              countries and supported over 200 documented local climate
              initiatives.
            </p>
          </div>

          <div className="mt-12 grid gap-6 border-t border-[var(--border-subtle)] pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {VERIFIED_IMPACT_METRICS.map((metric) => (
              <div key={metric.label}>
                <p className="tabular-metrics text-[32px] font-bold leading-none text-[var(--text-primary)]">
                  {metric.value}
                </p>
                <p className="mt-2 text-[14px] font-semibold text-[var(--text-primary)]">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mission & Vision Split */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <Card tone="forest" padding="lg">
            <h2 className="type-h2 text-[#D5FF7B]">Our Mission</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[#F7F9F8]">
              To equip young Africans aged 30 and under with practical climate
              leadership training, cross-border peer collaboration, and
              accountable field execution so they can deliver measurable
              environmental solutions in their own communities.
            </p>
          </Card>

          <Card tone="surface" padding="lg">
            <h2 className="type-h2 text-[var(--text-primary)]">Our Vision</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[var(--text-secondary)]">
              A resilient, low-carbon Africa led by an interconnected network of
              community climate practitioners, green-economy builders, and
              policy advocates whose work is verified, visible, and scaled
              across all 54 nations.
            </p>
          </Card>
        </div>
      </section>

      {/* Pan-African Operating Model */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="type-h1 text-[var(--text-primary)]">
            How the Pan-African Model Works
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-[var(--text-secondary)]">
            Every program decision is optimized for mobile-first access,
            cross-country teamwork, and real-world documentation.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} padding="lg">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#012722] text-[#D5FF7B]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 type-h3 text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                  {item.body}
                </p>
              </Card>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-[16px] border border-[#0F4A42] bg-[#012722] p-8 text-[#F7F9F8]">
          <div className="max-w-xl">
            <h2 className="type-h2 text-[#F7F9F8]">
              Ready to join Cohort V or partner with LeadGreen?
            </h2>
            <p className="mt-2 text-[15px] text-[#A3B8B4]">
              Review our 12-week English-only Cohort V eligibility criteria or
              explore our Q1 accelerator tracks.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/Apply.html" variant="lime" pill>
              Cohort V Application
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ButtonLink>
            <ButtonLink
              href="/programs"
              variant="secondary"
              pill
              className="border-[#0F4A42] text-[#F7F9F8] hover:bg-[#05332D]"
            >
              View Programs
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
