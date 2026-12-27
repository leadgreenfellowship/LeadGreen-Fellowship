import { createHash } from "crypto";
import { NextResponse } from "next/server";
import {
  corsHeaders,
  isAllowedCaller,
  isSupabaseAdminConfigured,
  supabaseRest,
  verifyFirebaseAdminToken,
} from "@/lib/supabase-admin";

export const runtime = "nodejs";

/* ============================================================================
 * LeadGreen Fellowship — Cohort Applications API (Supabase Postgres)
 * - POST: Public Cohort V application intake (validates eligibility, relays
 *   headshot to Cloudinary so DB rows stay ~3 KB, cleans up abandoned & draft rows)
 * - GET: Admin-only (verified Firebase Admin token) — supports ?id=<uuid>,
 *   ?cohort=Cohort V&mode=list|analytics
 * - PATCH: Admin-only — updates admin_note, application_status, decision
 * ========================================================================== */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ALLOWED_STATUSES = new Set([
  "pending",
  "under_review",
  "selected",
  "not_selected",
]);

const CLOUDINARY_CLOUD_NAME = "evtfcuco";
const CLOUDINARY_UPLOAD_PRESET = "leadgreen_projects";
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

function str(val: unknown, maxLen = 4000): string {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

function strArray(val: unknown, maxItems = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, maxItems);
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
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      secure_url?: string;
    };
    return res.ok && data.secure_url ? data.secure_url : null;
  } catch {
    return null;
  }
}

interface SupabaseApplicationRow {
  id: string;
  cohort: string;
  program_duration_weeks?: number;
  medium_of_instruction?: string;
  application_status: string;
  first_name: string;
  last_name?: string;
  full_name: string;
  email: string;
  whatsapp?: string;
  country: string;
  city?: string;
  age?: number | null;
  english_proficiency?: string;
  languages?: string;
  referral_source?: string;
  headshot_url?: string;
  has_headshot?: boolean;
  current_status?: string;
  current_status_other?: string;
  field_of_study?: string;
  previous_participation?: string;
  action_plan_30_days?: string;
  environmental_interests?: string[];
  initiative_example?: string;
  lead_mission_interest?: string;
  why_cohort_v?: string;
  skills_to_develop?: string;
  five_year_vision?: string;
  weekly_hours?: string;
  commit_full_duration?: string;
  cross_border_collab?: string;
  participate_mission?: string;
  collaborative_skills?: string[];
  shared_output_willingness?: string;
  certificate_fee_acknowledged?: string;
  declaration_consent?: boolean;
  checklists?: Record<string, boolean>;
  admin_note?: string;
  decision?: string;
  reviewed_by?: string;
  reviewed_at?: string | null;
  submitted_at: string;
}

function mapRowToClient(row: SupabaseApplicationRow) {
  return {
    id: row.id,
    _source: "supabase",
    _collection: "supabase:cohort_applications",
    cohort: row.cohort || "Cohort V",
    programDurationWeeks: row.program_duration_weeks ?? 12,
    mediumOfInstruction: row.medium_of_instruction || "English",
    applicationStatus: row.application_status || "pending",
    firstName: row.first_name || "",
    lastName: row.last_name || "",
    fullName: row.full_name || `${row.first_name || ""} ${row.last_name || ""}`.trim(),
    email: row.email || "",
    whatsapp: row.whatsapp || "",
    country: row.country || "",
    city: row.city || "",
    age: row.age ?? null,
    englishProficiency: row.english_proficiency || "",
    languages: row.languages || "English",
    referralSource: row.referral_source || "",
    headshotUrl: row.headshot_url || "",
    hasHeadshot: Boolean(row.has_headshot),
    currentStatus: row.current_status || "",
    currentStatusOther: row.current_status_other || "",
    fieldOfStudy: row.field_of_study || "",
    previousParticipation: row.previous_participation || "",
    actionPlan30Days: row.action_plan_30_days || "",
    environmentalInterests: Array.isArray(row.environmental_interests)
      ? row.environmental_interests
      : [],
    initiativeExample: row.initiative_example || "",
    leadMissionInterest: row.lead_mission_interest || "",
    whyCohortV: row.why_cohort_v || "",
    skillsToDevelop: row.skills_to_develop || "",
    fiveYearVision: row.five_year_vision || "",
    weeklyHours: row.weekly_hours || "",
    commitFullDuration: row.commit_full_duration || "",
    crossBorderCollab: row.cross_border_collab || "",
    participateMission: row.participate_mission || "",
    teamProjectComfortable: row.participate_mission || "",
    collaborativeSkills: Array.isArray(row.collaborative_skills)
      ? row.collaborative_skills
      : [],
    sharedOutputWillingness: row.shared_output_willingness || "",
    certificateFeeAcknowledged: row.certificate_fee_acknowledged || "",
    declarationConsent: Boolean(row.declaration_consent),
    checklists: row.checklists || {},
    adminNote: row.admin_note || "",
    decision: row.decision || "",
    reviewedBy: row.reviewed_by || "",
    reviewedAt: row.reviewed_at || null,
    submittedAt: row.submitted_at,
  };
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders(req, "GET, POST, PATCH, OPTIONS"),
  });
}

export async function GET(req: Request) {
  const headers = corsHeaders(req, "GET, POST, PATCH, OPTIONS");

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: "SUPABASE_NOT_CONFIGURED",
        error: "SUPABASE_SECRET_KEY is not configured in Vercel environment variables yet.",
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

  const url = new URL(req.url);
  const id = (url.searchParams.get("id") || "").trim();
  const cohort = (url.searchParams.get("cohort") || "Cohort V").trim();
  const mode = (url.searchParams.get("mode") || "list").trim().toLowerCase();

  try {
    if (id) {
      if (!UUID_PATTERN.test(id)) {
        return NextResponse.json(
          { ok: false, code: "INVALID_ID", error: "Invalid application ID." },
          { status: 400, headers }
        );
      }
      const res = await supabaseRest(
        `cohort_applications?id=eq.${encodeURIComponent(id)}&select=*&limit=1`
      );
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: `Supabase read failed (HTTP ${res.status}).` },
          { status: 502, headers }
        );
      }
      const rows = (await res.json()) as SupabaseApplicationRow[];
      if (!rows.length) {
        return NextResponse.json(
          { ok: false, code: "NOT_FOUND", error: "Application not found." },
          { status: 404, headers }
        );
      }
      return NextResponse.json(
        { ok: true, application: mapRowToClient(rows[0]) },
        { status: 200, headers }
      );
    }

    // Column projection keeps dashboard & analytics fast and lightweight
    const selectCols =
      mode === "analytics"
        ? "id,cohort,country,current_status,environmental_interests,referral_source,lead_mission_interest,certificate_fee_acknowledged,weekly_hours,application_status,submitted_at"
        : mode === "export"
          ? "*"
          : "id,cohort,first_name,last_name,full_name,email,whatsapp,country,city,age,current_status,field_of_study,environmental_interests,referral_source,lead_mission_interest,certificate_fee_acknowledged,weekly_hours,commit_full_duration,participate_mission,admin_note,application_status,submitted_at";

    const params = new URLSearchParams();
    params.set("select", selectCols);
    params.set("order", "submitted_at.desc");
    params.set("limit", "5000");
    if (cohort && cohort.toLowerCase() !== "all") {
      params.set("cohort", `eq.${cohort}`);
    }

    const res = await supabaseRest(`cohort_applications?${params.toString()}`);
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return NextResponse.json(
        { ok: false, error: `Supabase query failed (HTTP ${res.status}): ${txt.slice(0, 160)}` },
        { status: 502, headers }
      );
    }

    const rows = (await res.json()) as SupabaseApplicationRow[];
    return NextResponse.json(
      {
        ok: true,
        count: rows.length,
        applications: rows.map(mapRowToClient),
      },
      { status: 200, headers }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to load applications.",
      },
      { status: 502, headers }
    );
  }
}

export async function POST(req: Request) {
  const headers = corsHeaders(req, "GET, POST, PATCH, OPTIONS");

  if (!isAllowedCaller(req)) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Forbidden origin." },
      { status: 403, headers }
    );
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        code: "SUPABASE_NOT_CONFIGURED",
        error: "SUPABASE_SECRET_KEY is not configured yet.",
      },
      { status: 503, headers }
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

  const fullName = str(body.fullName, 160);
  const firstName = str(body.firstName, 100) || fullName.split(/\s+/)[0] || "";
  const lastName = str(body.lastName, 120) || fullName.split(/\s+/).slice(1).join(" ");
  const email = str(body.email, 160).toLowerCase();
  const country = str(body.country, 120);
  const ageNum = Number(body.age);
  const englishProficiency = str(body.englishProficiency, 20);

  if (!firstName || !email || !EMAIL_PATTERN.test(email) || !country) {
    return NextResponse.json(
      { ok: false, error: "Full name, valid email address, and country are required." },
      { status: 400, headers }
    );
  }
  if (!Number.isFinite(ageNum) || ageNum < 10 || ageNum > 30) {
    return NextResponse.json(
      { ok: false, error: "Applicants must be aged 30 and under for Cohort V." },
      { status: 400, headers }
    );
  }
  if (englishProficiency !== "Yes") {
    return NextResponse.json(
      { ok: false, error: "Cohort V is conducted strictly in English." },
      { status: 400, headers }
    );
  }

  // Relay base64 headshot to Cloudinary so Postgres rows remain tiny (~3 KB)
  let finalHeadshotUrl = "";
  const rawHeadshot = typeof body.headshotUrl === "string" ? body.headshotUrl.trim() : "";
  if (rawHeadshot.startsWith("https://")) {
    finalHeadshotUrl = rawHeadshot.slice(0, 500);
  } else if (rawHeadshot.startsWith("data:image/")) {
    const uploaded = await uploadHeadshotToCloudinary(rawHeadshot);
    finalHeadshotUrl = uploaded || "";
  }

  const record = {
    cohort: str(body.cohort, 40) || "Cohort V",
    program_duration_weeks: 12,
    medium_of_instruction: "English",
    application_status: "pending",
    first_name: firstName,
    last_name: lastName,
    full_name: fullName || `${firstName} ${lastName}`.trim(),
    email,
    whatsapp: str(body.whatsapp, 60),
    country,
    city: str(body.city, 120),
    age: Math.round(ageNum),
    english_proficiency: englishProficiency,
    languages: "English",
    referral_source: str(body.referralSource, 120),
    headshot_url: finalHeadshotUrl,
    has_headshot: Boolean(finalHeadshotUrl || body.hasHeadshot),
    current_status: str(body.currentStatus, 100),
    current_status_other: str(body.currentStatusOther, 160),
    field_of_study: str(body.fieldOfStudy, 200),
    previous_participation: str(body.previousParticipation, 40),
    action_plan_30_days: str(body.actionPlan30Days, 4000),
    environmental_interests: strArray(body.environmentalInterests, 30),
    initiative_example: str(body.initiativeExample, 4000),
    lead_mission_interest: str(body.leadMissionInterest, 40),
    why_cohort_v: str(body.whyCohortV, 4000),
    skills_to_develop: str(body.skillsToDevelop, 4000),
    five_year_vision: str(body.fiveYearVision, 4000),
    weekly_hours: str(body.weeklyHours, 60),
    commit_full_duration: str(body.commitFullDuration, 80),
    cross_border_collab: str(body.crossBorderCollab, 80),
    participate_mission: str(body.participateMission || body.teamProjectComfortable, 40),
    collaborative_skills: strArray(body.collaborativeSkills, 80),
    shared_output_willingness: str(body.sharedOutputWillingness, 80),
    certificate_fee_acknowledged: str(body.certificateFeeAcknowledged, 40),
    declaration_consent: Boolean(body.declarationConsent),
    checklists: {
      programDescription: Boolean(body.checklistProgramDescription),
      ageAndEnglish: Boolean(body.checklistAgeAndEnglish),
      practicalMission: Boolean(body.checklistPracticalMission),
      certificateFee: Boolean(body.checklistCertificateFee),
      accurateInfo: Boolean(body.checklistAccurateInfo),
    },
  };

  try {
    const res = await supabaseRest("cohort_applications", {
      method: "POST",
      body: record,
      prefer: "return=representation",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        {
          ok: false,
          error: `Unable to save application (HTTP ${res.status}): ${errText.slice(0, 160)}`,
        },
        { status: 500, headers }
      );
    }

    const inserted = (await res.json()) as SupabaseApplicationRow[];
    const createdId = inserted[0]?.id || "";

    // Best-effort cleanup of abandoned lead & cloud resume draft
    const abandonedId = str(body.abandonedDraftId, 128);
    if (abandonedId && UUID_PATTERN.test(abandonedId)) {
      await supabaseRest(
        `cohort_abandoned_applications?id=eq.${encodeURIComponent(abandonedId)}`,
        { method: "DELETE" }
      ).catch(() => {});
    }

    const resumeToken = str(body.resumeToken, 80);
    if (resumeToken && TOKEN_PATTERN.test(resumeToken)) {
      const tokenHash = createHash("sha256").update(resumeToken, "utf8").digest("hex");
      await supabaseRest(
        `application_drafts?token_hash=eq.${encodeURIComponent(tokenHash)}`,
        { method: "DELETE" }
      ).catch(() => {});
    }

    return NextResponse.json(
      {
        ok: true,
        id: createdId,
        storage: "supabase",
        headshotUrl: finalHeadshotUrl,
      },
      { status: 201, headers }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Application submission failed.",
      },
      { status: 502, headers }
    );
  }
}

export async function PATCH(req: Request) {
  const headers = corsHeaders(req, "GET, POST, PATCH, OPTIONS");

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { ok: false, code: "SUPABASE_NOT_CONFIGURED", error: "Supabase not configured." },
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
      { ok: false, error: "Invalid JSON body." },
      { status: 400, headers }
    );
  }

  const id = str(body.id, 64);
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { ok: false, error: "A valid application UUID is required." },
      { status: 400, headers }
    );
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.adminNote === "string") {
    patch.admin_note = body.adminNote.slice(0, 4000);
  }
  if (typeof body.applicationStatus === "string") {
    const st = body.applicationStatus.trim();
    if (!ALLOWED_STATUSES.has(st)) {
      return NextResponse.json(
        { ok: false, error: "Invalid applicationStatus value." },
        { status: 400, headers }
      );
    }
    patch.application_status = st;
    patch.decision = st;
    patch.reviewed_at = new Date().toISOString();
    patch.reviewed_by = admin.email || admin.uid;
  }

  try {
    const res = await supabaseRest(
      `cohort_applications?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: patch,
        prefer: "return=representation",
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Update failed (HTTP ${res.status}).` },
        { status: 502, headers }
      );
    }
    const rows = (await res.json()) as SupabaseApplicationRow[];
    return NextResponse.json(
      { ok: true, application: rows[0] ? mapRowToClient(rows[0]) : null },
      { status: 200, headers }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Update failed." },
      { status: 502, headers }
    );
  }
}
