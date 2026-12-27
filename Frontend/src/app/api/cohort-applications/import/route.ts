import { NextResponse } from "next/server";
import {
  corsHeaders,
  isSupabaseAdminConfigured,
  supabaseRest,
  verifyFirebaseAdminToken,
} from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 60;

/* ============================================================================
 * LeadGreen Fellowship — Admin One-Way Firebase Cohort V -> Supabase Importer
 * - Strictly Admin-authenticated via verified Firebase Admin ID token.
 * - Strictly ONE-WAY & ADDITIVE: never modifies or deletes Firebase records.
 * - Deduplicates by lower(email) within the target cohort (default "Cohort V")
 *   against both existing Supabase rows and duplicates inside the same batch.
 * - Relays any base64 headshotUrl to Cloudinary so Postgres rows stay ~3 KB.
 * ========================================================================== */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_STATUSES = new Set([
  "pending",
  "under_review",
  "selected",
  "not_selected",
]);

const CLOUDINARY_CLOUD_NAME = "evtfcuco";
const CLOUDINARY_UPLOAD_PRESET = "leadgreen_projects";
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
const MAX_BATCH_SIZE = 50;

function str(val: unknown, maxLen = 4000): string {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

function strArray(val: unknown, maxItems = 80): string[] {
  if (Array.isArray(val)) {
    return val
      .filter((v): v is string => typeof v === "string")
      .map((v) => v.trim().slice(0, 160))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  if (typeof val === "string" && val.trim()) {
    return val
      .split(",")
      .map((s) => s.trim().slice(0, 160))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  return [];
}

function parseIsoTimestamp(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === "string") {
    const parsed = new Date(val);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
  }
  if (typeof val === "number" && Number.isFinite(val)) {
    const ms = val > 1e12 ? val : val * 1000;
    const parsed = new Date(ms);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
  }
  if (typeof val === "object" && val !== null) {
    const obj = val as Record<string, unknown>;
    const secs =
      typeof obj.seconds === "number"
        ? obj.seconds
        : typeof obj._seconds === "number"
          ? obj._seconds
          : null;
    if (secs !== null && Number.isFinite(secs)) {
      const parsed = new Date(secs * 1000);
      return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
    }
  }
  return null;
}

function normalizeStatus(val: unknown): string {
  const raw = str(val, 40).toLowerCase().replace(/\s+/g, "_");
  if (ALLOWED_STATUSES.has(raw)) return raw;
  if (raw === "submitted") return "pending";
  if (raw === "reviewing" || raw === "in_review") return "under_review";
  if (raw === "approved" || raw === "accepted") return "selected";
  if (raw === "rejected" || raw === "declined") return "not_selected";
  return "pending";
}

function normalizeAge(val: unknown): number | null {
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  return rounded >= 10 && rounded <= 30 ? rounded : null;
}

async function uploadHeadshotToCloudinary(
  dataUrl: string
): Promise<string | null> {
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(dataUrl)) return null;
  if (dataUrl.length > 3_500_000) return null;

  const params = new URLSearchParams();
  params.append("file", dataUrl);
  params.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  params.append("folder", "leadgreen/headshots/cohort-v");

  try {
    const res = await fetch(CLOUDINARY_UPLOAD_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      signal: AbortSignal.timeout(12_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      secure_url?: string;
    };
    return res.ok && data.secure_url ? data.secure_url : null;
  } catch {
    return null;
  }
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders(req, "POST, OPTIONS"),
  });
}

export async function POST(req: Request) {
  const headers = corsHeaders(req, "POST, OPTIONS");

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: "SUPABASE_NOT_CONFIGURED",
        error: "SUPABASE_SECRET_KEY is not configured in Vercel environment variables.",
      },
      { status: 503, headers }
    );
  }

  const admin = await verifyFirebaseAdminToken(req);
  if (!admin) {
    return NextResponse.json(
      { ok: false, code: "UNAUTHORIZED", error: "Admin authentication required." },
      { status: 401, headers }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Request body must be valid JSON." },
      { status: 400, headers }
    );
  }

  const rawItems = Array.isArray(body.applications) ? body.applications : null;
  if (!rawItems) {
    return NextResponse.json(
      { ok: false, error: "Body must include an 'applications' array." },
      { status: 400, headers }
    );
  }

  if (rawItems.length === 0) {
    return NextResponse.json(
      { ok: true, imported: 0, skippedDuplicates: 0, skippedInvalid: 0, errors: [] },
      { status: 200, headers }
    );
  }

  if (rawItems.length > MAX_BATCH_SIZE) {
    return NextResponse.json(
      {
        ok: false,
        error: `Batch too large (max ${MAX_BATCH_SIZE} applications per request).`,
      },
      { status: 400, headers }
    );
  }

  const targetCohort = str(body.cohort, 40) || "Cohort V";

  try {
    let skippedDuplicates = 0;
    let skippedInvalid = 0;
    const errors: string[] = [];
    const batchUnique = new Map<string, Record<string, unknown>>();

    for (const entry of rawItems) {
      if (!entry || typeof entry !== "object") {
        skippedInvalid++;
        continue;
      }
      const item = entry as Record<string, unknown>;
      const email = str(item.email, 160).toLowerCase();
      if (!email || !EMAIL_PATTERN.test(email)) {
        skippedInvalid++;
        continue;
      }
      if (batchUnique.has(email)) {
        skippedDuplicates++;
        continue;
      }
      batchUnique.set(email, item);
    }

    const batchEmails = Array.from(batchUnique.keys());
    const existingEmails = new Set<string>();

    if (batchEmails.length > 0) {
      // Query ONLY the emails in this batch via PostgREST `in.(...)` so dedup works even past 1,000+ total rows
      const inList = batchEmails
        .map((e) => `"${e.replace(/["\\]/g, "")}"`)
        .join(",");
      const existingRes = await supabaseRest(
        `cohort_applications?cohort=eq.${encodeURIComponent(targetCohort)}&email=in.(${encodeURIComponent(inList)})&select=email`
      );
      if (!existingRes.ok) {
        const txt = await existingRes.text().catch(() => "");
        return NextResponse.json(
          {
            ok: false,
            error: `Could not check existing Supabase applications (HTTP ${existingRes.status}): ${txt.slice(0, 160)}`,
          },
          { status: 500, headers }
        );
      }

      const existingRows = (await existingRes.json()) as Array<{ email?: string }>;
      for (const r of existingRows) {
        if (typeof r.email === "string" && r.email.trim()) {
          existingEmails.add(r.email.trim().toLowerCase());
        }
      }
    }

    const candidates: Array<{ raw: Record<string, unknown>; email: string }> = [];
    for (const [email, raw] of batchUnique.entries()) {
      if (existingEmails.has(email)) {
        skippedDuplicates++;
      } else {
        candidates.push({ raw, email });
      }
    }

    async function fetchExactTotal(): Promise<number | null> {
      try {
        const countRes = await supabaseRest(
          `cohort_applications?cohort=eq.${encodeURIComponent(targetCohort)}&select=id&limit=1`,
          { prefer: "count=exact" }
        );
        const range = countRes.headers.get("content-range") || "";
        const m = range.match(/\/(\d+)$/);
        return m ? Number(m[1]) : null;
      } catch {
        return null;
      }
    }

    if (candidates.length === 0) {
      return NextResponse.json(
        {
          ok: true,
          imported: 0,
          skippedDuplicates,
          skippedInvalid,
          totalInSupabase: await fetchExactTotal(),
          errors,
        },
        { status: 200, headers }
      );
    }

    // 2. Transform each non-duplicate record (relaying base64 headshots to Cloudinary)
    const recordsToInsert: Array<Record<string, unknown>> = [];

    // Process in small parallel chunks (4) so Cloudinary relays stay fast
    for (let i = 0; i < candidates.length; i += 4) {
      const slice = candidates.slice(i, i + 4);
      const built = await Promise.all(
        slice.map(async ({ raw, email }) => {
          const fullNameInput = str(raw.fullName, 160);
          const firstNameInput = str(raw.firstName, 100);
          const lastNameInput = str(raw.lastName, 120);
          const firstName =
            firstNameInput || fullNameInput.split(/\s+/)[0] || email.split("@")[0] || "Applicant";
          const lastName =
            lastNameInput ||
            (firstNameInput ? "" : fullNameInput.split(/\s+/).slice(1).join(" "));
          const fullName =
            fullNameInput || `${firstName} ${lastName}`.trim() || firstName;
          const country = str(raw.country, 120) || "Unspecified";

          let finalHeadshotUrl = "";
          const rawHeadshot =
            typeof raw.headshotUrl === "string"
              ? raw.headshotUrl.trim()
              : typeof raw.photoURL === "string"
                ? raw.photoURL.trim()
                : "";
          if (rawHeadshot.startsWith("https://")) {
            finalHeadshotUrl = rawHeadshot.slice(0, 500);
          } else if (rawHeadshot.startsWith("data:image/")) {
            const uploaded = await uploadHeadshotToCloudinary(rawHeadshot);
            finalHeadshotUrl = uploaded || "";
          }

          const checklistsRaw =
            raw.checklists && typeof raw.checklists === "object"
              ? (raw.checklists as Record<string, unknown>)
              : {};
          const checklists: Record<string, boolean> = {
            programDescription: Boolean(
              checklistsRaw.programDescription ?? raw.checklistProgramDescription
            ),
            ageAndEnglish: Boolean(
              checklistsRaw.ageAndEnglish ?? raw.checklistAgeAndEnglish
            ),
            practicalMission: Boolean(
              checklistsRaw.practicalMission ?? raw.checklistPracticalMission
            ),
            certificateFee: Boolean(
              checklistsRaw.certificateFee ?? raw.checklistCertificateFee
            ),
            accurateInfo: Boolean(
              checklistsRaw.accurateInfo ?? raw.checklistAccurateInfo
            ),
          };

          const submittedAtIso =
            parseIsoTimestamp(raw.submittedAt) || new Date().toISOString();
          const reviewedAtIso = parseIsoTimestamp(raw.reviewedAt);

          const statusVal = normalizeStatus(raw.applicationStatus || raw.decision);

          return {
            cohort: targetCohort,
            program_duration_weeks: 12,
            medium_of_instruction: str(raw.mediumOfInstruction, 40) || "English",
            application_status: statusVal,
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            email,
            whatsapp: str(raw.whatsapp || raw.phone, 60),
            country,
            city: str(raw.city, 120),
            age: normalizeAge(raw.age),
            english_proficiency: str(raw.englishProficiency, 20) || "Yes",
            languages: str(raw.languages, 120) || "English",
            referral_source: str(raw.referralSource, 120),
            headshot_url: finalHeadshotUrl,
            has_headshot: Boolean(finalHeadshotUrl || raw.hasHeadshot),
            current_status: str(raw.currentStatus || raw.gender, 100),
            current_status_other: str(raw.currentStatusOther, 160),
            field_of_study: str(raw.fieldOfStudy || raw.education, 200),
            previous_participation: str(
              raw.previousParticipation || raw.impactExperience,
              400
            ),
            action_plan_30_days: str(
              raw.actionPlan30Days || raw.environmentalProblem,
              4000
            ),
            environmental_interests: strArray(
              raw.environmentalInterests ?? raw.climateArea,
              30
            ),
            initiative_example: str(
              raw.initiativeExample || raw.leadershipExperience,
              4000
            ),
            lead_mission_interest: str(
              raw.leadMissionInterest || raw.leadInterest,
              40
            ),
            why_cohort_v: str(raw.whyCohortV || raw.whyLeadGreen, 4000),
            skills_to_develop: str(raw.skillsToDevelop, 4000),
            five_year_vision: str(raw.fiveYearVision || raw.desiredChange, 4000),
            weekly_hours: str(raw.weeklyHours || raw.commitHours, 60),
            commit_full_duration: str(
              raw.commitFullDuration || raw.commitDuration,
              80
            ),
            cross_border_collab: str(raw.crossBorderCollab, 80),
            participate_mission: str(
              raw.participateMission || raw.teamProjectComfortable,
              40
            ),
            collaborative_skills: strArray(
              raw.collaborativeSkills ?? raw.proposedProject,
              80
            ),
            shared_output_willingness: str(raw.sharedOutputWillingness, 80),
            certificate_fee_acknowledged: str(
              raw.certificateFeeAcknowledged || raw.certificateFee,
              40
            ),
            declaration_consent: Boolean(raw.declarationConsent ?? true),
            checklists,
            admin_note: str(raw.adminNote, 4000),
            decision: str(raw.decision, 40) || (statusVal !== "pending" ? statusVal : ""),
            reviewed_by: str(raw.reviewedBy, 160),
            reviewed_at: reviewedAtIso,
            submitted_at: submittedAtIso,
          };
        })
      );
      recordsToInsert.push(...built);
    }

    // 3. Bulk insert into Supabase Postgres
    const insertRes = await supabaseRest("cohort_applications", {
      method: "POST",
      body: recordsToInsert,
      prefer: "return=representation",
      timeoutMs: 20_000,
    });

    if (!insertRes.ok) {
      const errText = await insertRes.text().catch(() => "");
      return NextResponse.json(
        {
          ok: false,
          error: `Supabase bulk insert failed (HTTP ${insertRes.status}): ${errText.slice(0, 220)}`,
        },
        { status: 500, headers }
      );
    }

    const inserted = (await insertRes.json().catch(() => [])) as Array<{ id: string }>;

    return NextResponse.json(
      {
        ok: true,
        imported: inserted.length,
        skippedDuplicates,
        skippedInvalid,
        totalInSupabase: await fetchExactTotal(),
        syncedBy: admin.email || admin.uid,
        errors,
      },
      { status: 200, headers }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Firebase import failed.",
      },
      { status: 500, headers }
    );
  }
}
