/* ============================================================================
 * LeadGreen Fellowship — Locked Program Facts & Verified Impact Data
 * ========================================================================== */

export interface ImpactMetric {
  value: string;
  label: string;
  detail: string;
}

export interface LeadGreenProgram {
  id: string;
  slug: string;
  title: string;
  cadence: string;
  language: string;
  tuitionModel: string;
  eligibility: string;
  status: "Flagship · Preparing Launch" | "Q1 Active Track" | "Open Registration";
  summary: string;
  outcomes: string[];
  ctaLabel: string;
  ctaHref: string;
}

export const VERIFIED_IMPACT_METRICS: ImpactMetric[] = [
  {
    value: "2,000",
    label: "Trained Climate Fellows",
    detail: "Young African leaders equipped across Cohorts I through IV.",
  },
  {
    value: "54",
    label: "African Countries",
    detail: "Full Pan-African representation across every region on the continent.",
  },
  {
    value: "200+",
    label: "Local Climate Projects",
    detail: "Documented grassroots environmental actions led in local communities.",
  },
  {
    value: "1,200+",
    label: "Training Hours Delivered",
    detail: "Live masterclasses, workshops, mentorship, and field implementation.",
  },
];

export const COHORT_V_FACTS = {
  name: "LeadGreen Fellowship — Cohort V",
  durationWeeks: 12,
  durationLabel: "12 Weeks Online",
  language: "Purely English",
  maxAge: 30,
  ageLabel: "Ages 30 & Under",
  tuitionLabel: "100% Free Core Training",
  projectLabel: "Required Collaborative Team Project",
  certificateLabel: "Paid Official Verified Certificate on Completion",
} as const;

export const LEADGREEN_PROGRAMS: LeadGreenProgram[] = [
  {
    id: "cohort-v",
    slug: "cohort-v",
    title: "LeadGreen Fellowship — Cohort V",
    cadence: "12 Weeks · 100% Online",
    language: "English Only",
    tuitionModel: "Free core training · Paid verified certificate",
    eligibility: "Young Africans aged 30 and under",
    status: "Flagship · Preparing Launch",
    summary:
      "Our flagship 12-week climate leadership fellowship combining structured weekly learning with a mandatory collaborative community climate mission.",
    outcomes: [
      "12 weeks of practical Pan-African climate leadership training in English",
      "Hands-on execution of a required collaborative team climate project",
      "Peer network spanning all 54 African countries and 2,000+ alumni",
      "Optional paid official verified lifetime certificate (English & French)",
    ],
    ctaLabel: "Open Cohort V Portal",
    ctaHref: "/Apply.html",
  },
  {
    id: "career-accelerator",
    slug: "career-accelerator",
    title: "Career Accelerator",
    cadence: "Q1 Executive Speaker Series & Labs",
    language: "English",
    tuitionModel: "Fellowship & Partner Track",
    eligibility: "Emerging climate & sustainability professionals",
    status: "Q1 Active Track",
    summary:
      "Intensive career readiness labs connecting African climate talent with global sustainability practitioners, green-economy recruiters, and portfolio mentors.",
    outcomes: [
      "Direct practitioner sessions with African & global climate leaders",
      "CV, LinkedIn, and climate portfolio clinics tailored to ESG & green jobs",
      "Mock interviews and strategic career roadmaps for impact roles",
    ],
    ctaLabel: "Apply via Fellowship Track",
    ctaHref: "/Apply.html",
  },
  {
    id: "tech-future-academy",
    slug: "tech-future-academy",
    title: "Tech Future Academy",
    cadence: "Q1 Applied Digital & Climate Tech",
    language: "English",
    tuitionModel: "Applied Skills Cohort",
    eligibility: "Youth builders & digital climate innovators",
    status: "Q1 Active Track",
    summary:
      "Bridging climate leadership with modern digital fluency — equipping young Africans to measure impact with data, automation, and AI-enabled tools.",
    outcomes: [
      "Practical digital workflows for climate monitoring and community reporting",
      "Applied AI, geospatial literacy, and low-bandwidth project tooling",
      "Capstone prototypes solving measurable local sustainability gaps",
    ],
    ctaLabel: "Register Interest",
    ctaHref: "/Apply.html",
  },
  {
    id: "scholarship-accelerator",
    slug: "scholarship-accelerator",
    title: "Scholarship Accelerator",
    cadence: "Intensive Application Sprint",
    language: "English & French",
    tuitionModel: "Low-cost access ($3.99 USD)",
    eligibility: "African youth targeting global climate & policy fellowships",
    status: "Open Registration",
    summary:
      "Structured bilingual preparation helping high-potential African leaders win international scholarships, graduate fellowships, and climate grants.",
    outcomes: [
      "Bilingual English & French live sessions and application playbooks",
      "Statement of purpose, referee strategy, and scholarship essay critiques",
      "Verified completion resources curated by successful scholarship alumni",
    ],
    ctaLabel: "Verify Credentials",
    ctaHref: "/ScholarshipAccelerator.html",
  },
];
