import Link from "next/link";
import { LeadGreenLogo } from "./LeadGreenLogo";

export function Footer() {
  return (
    <footer className="border-t border-[#0F4A42] bg-[#012722] text-[#F7F9F8]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <LeadGreenLogo size="md" inverted />
            <p className="max-w-md text-[15px] leading-relaxed text-[#A3B8B4]">
              A Pan-African youth climate leadership fellowship training young
              Africans across all 54 African countries to design, execute, and
              measure grassroots environmental action.
            </p>
            <p className="tabular-metrics text-[13px] font-semibold tracking-[0.06em] text-[#D5FF7B]">
              Learn. Act. Measure. Lead.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#D5FF7B]">
              Platform
            </h2>
            <ul className="space-y-2.5 text-[14px] text-[#A3B8B4]">
              <li>
                <Link href="/about" className="hover:text-[#F7F9F8]">
                  About LeadGreen
                </Link>
              </li>
              <li>
                <Link href="/programs" className="hover:text-[#F7F9F8]">
                  Programs &amp; Tracks
                </Link>
              </li>
              <li>
                <Link href="/fellows" className="hover:text-[#F7F9F8]">
                  Fellows Directory
                </Link>
              </li>
              <li>
                <a href="/CertificatePortal.html" className="hover:text-[#F7F9F8]">
                  Certificate Download Studio
                </a>
              </li>
              <li>
                <a href="/ProjectSubmission.html" className="hover:text-[#F7F9F8]">
                  Mission Submission Portal
                </a>
              </li>
              <li>
                <a href="/Apply.html" className="hover:text-[#F7F9F8]">
                  Cohort V Application
                </a>
              </li>
              <li>
                <a href="/Contact.html" className="hover:text-[#F7F9F8]">
                  Contact Us
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#D5FF7B]">
              Cohort V Standards
            </h2>
            <ul className="space-y-2 text-[14px] text-[#A3B8B4]">
              <li>12 weeks · 100% online · Purely English</li>
              <li>Open to young Africans aged 30 and under</li>
              <li>Free core training + required team project</li>
              <li>Official verified certificate paid on completion</li>
            </ul>
            <p className="pt-2 text-[13px] text-[#A3B8B4]">
              Secretariat:{" "}
              <a
                href="mailto:support@leadgreenfellowship.com"
                className="text-[#F7F9F8] underline hover:text-[#D5FF7B]"
              >
                support@leadgreenfellowship.com
              </a>
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[#0F4A42] pt-6 text-[13px] text-[#A3B8B4] sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {new Date().getFullYear()} LeadGreen Fellowship. Built for
            Pan-African climate leadership.
          </p>
          <p className="tabular-metrics text-[12px]">
            2,000 Fellows &middot; 54 African Countries &middot; 200+ Local
            Projects
          </p>
        </div>
      </div>
    </footer>
  );
}
