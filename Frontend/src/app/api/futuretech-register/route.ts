import { NextResponse } from "next/server";
import {
  corsHeaders,
  isAllowedCaller,
  isSupabaseAdminConfigured,
  supabaseRest,
  verifyFirebaseAdminToken,
} from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 30;

/* ============================================================================
 * LeadGreen FutureTech Academy — Course & Masterclass Registration API
 * - POST (public): Validates input, checks honeypot, upserts cleanly into
 *   Supabase `public.futuretech_registrations` keyed on (email, registration_type).
 * - GET (Admin-only): Requires verified Firebase Admin Bearer token.
 * ========================================================================== */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_REG_TYPES = new Set([
  "live_class_paid_10usd",
  "free_masterclass",
  "pilot_priority",
  "scholarship_inquiry",
]);
const ALLOWED_EXPERIENCE = new Set([
  "zero_code",
  "beginner",
  "some_code",
  "experienced",
]);
const ALLOWED_INTERESTS = new Set([
  "Personal Portfolio / Website",
  "Business or Startup App",
  "Community / Student Tool",
  "Not sure yet — teach me from scratch",
  "AI Coding & Websites",
]);

function cleanStr(val: unknown, maxLen = 160): string {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

function cleanInterests(val: unknown): string[] {
  if (!Array.isArray(val)) return ["Personal Portfolio / Website"];
  const valid = val
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter((v) => ALLOWED_INTERESTS.has(v));
  const unique = Array.from(new Set(valid));
  return unique.length ? unique.slice(0, 6) : ["Personal Portfolio / Website"];
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders(req, "GET, POST, OPTIONS"),
  });
}

export async function GET(req: Request) {
  const headers = corsHeaders(req, "GET, POST, OPTIONS");

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { ok: false, code: "SUPABASE_NOT_CONFIGURED", error: "Database unavailable." },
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
  const regType = cleanStr(url.searchParams.get("type"), 40);
  const rawLimit = Number(url.searchParams.get("limit") || 500);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(2000, Math.round(rawLimit)))
    : 500;

  try {
    const params = new URLSearchParams();
    params.set(
      "select",
      "id,full_name,email,whatsapp,country,learner_role,experience_level,build_interests,registration_type,track,utm_source,utm_campaign,referral_code,status,created_at,updated_at"
    );
    params.set("order", "created_at.desc");
    params.set("limit", String(limit));
    if (regType && ALLOWED_REG_TYPES.has(regType)) {
      params.set("registration_type", `eq.${regType}`);
    }

    const res = await supabaseRest(`futuretech_registrations?${params.toString()}`);
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: "Unable to load FutureTech registrations." },
        { status: 500, headers }
      );
    }

    const rows = (await res.json()) as Array<Record<string, unknown>>;
    return NextResponse.json(
      { ok: true, count: rows.length, registrations: rows },
      { status: 200, headers }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to load FutureTech registrations right now." },
      { status: 500, headers }
    );
  }
}

export async function POST(req: Request) {
  const headers = corsHeaders(req, "GET, POST, OPTIONS");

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
        error: "Registration service is temporarily unavailable. Please email hello@leadgreenfellowship.com.",
      },
      { status: 503, headers }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400, headers }
    );
  }

  // Silent honeypot guard against simple form bots
  if (typeof body.companyWebsite === "string" && body.companyWebsite.trim().length > 0) {
    return NextResponse.json(
      { ok: true, id: "accepted", alreadyRegistered: false },
      { status: 200, headers }
    );
  }

  const fullName = cleanStr(body.fullName, 140);
  const email = cleanStr(body.email, 160).toLowerCase();
  const whatsapp = cleanStr(body.whatsapp, 40);
  const country = cleanStr(body.country, 100);
  const currentRole = cleanStr(body.currentRole, 80);
  const rawExp = cleanStr(body.experienceLevel, 40);
  const experienceLevel = ALLOWED_EXPERIENCE.has(rawExp) ? rawExp : "beginner";
  const rawType = cleanStr(body.registrationType, 40);
  const registrationType = ALLOWED_REG_TYPES.has(rawType)
    ? rawType
    : "live_class_paid_10usd";
  const buildInterests = cleanInterests(body.buildInterests);

  if (!fullName || fullName.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Please enter your full name." },
      { status: 400, headers }
    );
  }
  if (!email || !EMAIL_PATTERN.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address." },
      { status: 400, headers }
    );
  }
  if (!whatsapp || whatsapp.replace(/\D/g, "").length < 7) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid WhatsApp number with country code." },
      { status: 400, headers }
    );
  }
  if (!country) {
    return NextResponse.json(
      { ok: false, error: "Please select your country." },
      { status: 400, headers }
    );
  }

  const payload = {
    full_name: fullName,
    email,
    whatsapp,
    country,
    learner_role: currentRole,
    experience_level: experienceLevel,
    build_interests: buildInterests,
    registration_type: registrationType,
    track: "Build and Launch Your First App with AI",
    utm_source: cleanStr(body.utmSource, 80),
    utm_campaign: cleanStr(body.utmCampaign, 80),
    referral_code: cleanStr(body.referralCode, 80),
    updated_at: new Date().toISOString(),
  };

  try {
    // Check if already registered for this registration_type so we can tailor confirmation copy
    const existingRes = await supabaseRest(
      `futuretech_registrations?email=eq.${encodeURIComponent(email)}&registration_type=eq.${encodeURIComponent(registrationType)}&select=id&limit=1`
    );
    const existingRows = existingRes.ok
      ? ((await existingRes.json().catch(() => [])) as Array<{ id: string }>)
      : [];
    const alreadyRegistered = existingRows.length > 0;

    const upsertRes = await supabaseRest(
      "futuretech_registrations?on_conflict=email,registration_type",
      {
        method: "POST",
        body: payload,
        prefer: "resolution=merge-duplicates,return=representation",
      }
    );

    if (!upsertRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "We could not save your registration right now. Please try again or email hello@leadgreenfellowship.com.",
        },
        { status: 500, headers }
      );
    }

    const saved = (await upsertRes.json().catch(() => [])) as Array<{ id: string }>;

    return NextResponse.json(
      {
        ok: true,
        id: saved[0]?.id || existingRows[0]?.id || "",
        alreadyRegistered,
        registrationType,
        storage: "supabase",
      },
      { status: alreadyRegistered ? 200 : 201, headers }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Registration could not be completed right now. Please try again shortly.",
      },
      { status: 500, headers }
    );
  }
}
