import type { Metadata } from "next";
import { CohortVApplyClient } from "@/components/CohortVApplyClient";

export const metadata: Metadata = {
  title: "Apply — Cohort V",
  description:
    "Apply for LeadGreen Fellowship Cohort V — 12 weeks online, purely in English, for young Africans aged 30 and under. Free core training, required team project, paid verified certificate.",
};

export default function ApplyPage() {
  return (
    <div>
      <section className="border-b border-[#0F4A42] bg-[#012722] text-[#F7F9F8]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="type-display text-[#F7F9F8]">
              Cohort V Fellowship Application
            </h1>
            <p className="mt-4 text-[17px] leading-[1.55] text-[#A3B8B4]">
              A 12-week, 100% online climate leadership fellowship conducted
              purely in English for young Africans aged 30 and under. Core
              training is free; every fellow completes a required team project,
              with an official verified certificate paid upon completion.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <CohortVApplyClient />
      </section>
    </div>
  );
}
