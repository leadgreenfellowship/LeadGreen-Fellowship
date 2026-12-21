import type { Metadata } from "next";
import { FellowsDirectoryClient } from "@/components/FellowsDirectoryClient";

export const metadata: Metadata = {
  title: "Fellows Directory",
  description:
    "Discover verified LeadGreen Fellowship alumni leading grassroots climate action across all 54 African countries.",
};

export default function FellowsPage() {
  return (
    <div>
      <section className="border-b border-[#0F4A42] bg-[#012722] text-[#F7F9F8]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="type-display text-[#F7F9F8]">
              Pan-African Fellows Directory
            </h1>
            <p className="mt-4 text-[17px] leading-[1.55] text-[#A3B8B4]">
              Verified climate leaders and alumni across 54 African countries
              driving measurable environmental solutions from Cohorts I through
              IV and beyond.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <FellowsDirectoryClient />
      </section>
    </div>
  );
}
