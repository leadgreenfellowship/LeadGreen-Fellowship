import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { Resend } from "resend";
import { buildApplicationDraftResumeEmail } from "@/lib/email-templates";
import { isSupabaseAdminConfigured, supabaseRest } from "@/lib/supabase-admin";

export const runtime = "nodejs";

/* ============================================================================
 * LeadGreen Fellowship — Isolated Cohort V Application Draft API
 * Strictly writes ONLY to `application_drafts/{tokenHash}` (SHA-256 of bearer token).
 * NEVER reads, updates, or deletes `applications`, `certificate_payments`,
 * `certificate_fellows`, `alumni`, `missions`, or `abandoned_applications`.
 * ========================================================================== */

const FIREBASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "leadgreen-fellowship";
const FIREBASE_WEB_API_KEY =
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
  process.env.FIREBASE_WEB_API_KEY ||
  "AIzaSyA5lPT8Fyp265fvebWq4BelNE0dYxuWvCE";

const DRAFTS_COLLECTION = "application_drafts";
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/(default)/documents`;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_BYTES = 64 * 1024;
const DRAFT_TTL_DAYS = 30;
const EMAIL_COOLDOWN_MS = 30_000;

const ALLOWED_BOOL_FIELDS = new Set([
  "chkProgram",
  "chkAgeEnglish",
  "chkMission",
  "chkCertificateFee",
  "chkAccurate",
  "declarationConsent",
  "hasHeadshot",
]);

const ALLOWED_STRING_FIELDS = new Set([
  "fullName",
  "email",
  "whatsapp",
  "country",
  "city",
  "age",
  "headshotFileName",
  "englishProficiency",
  "referralSource",
  "currentStatus",
  "currentStatusOther",
  "fieldOfStudy",
  "previousParticipation",
  "actionPlan30Days",
  "initiativeExample",
  "leadMissionInterest",
  "whyCohortV",
  "skillsToDevelop",
  "fiveYearVision",
  "weeklyHours",
  "commitFullDuration",
  "crossBorderCollab",
  "participateMission",
  "sharedOutputWillingness",
  "certificateFeeAcknowledged",
]);

const ALLOWED_ARRAY_FIELDS = new Set(["environmentalInterests", "collabSkills"]);

const ALLOWED_ORIGINS = new Set([
  "https://www.leadgreenfellowship.com",
  "https://leadgreenfellowship.com",
  "https://leadgreen-fellowship.web.app",
  "https://leadgreen-fellowship.firebaseapp.com",
  "http://localhost:3000",
  "http://localhost:5000",
  "http://127.0.0.1:5500",
]);

// Best-effort per-instance cooldown for outbound resume emails
const recentEmailCooldown = new Map<string, number>();

function baseHeaders(req: Request, isSensitiveGet = false): HeadersInit {
  const origin = req.headers.get("origin") || "";
  const allowOrigin =
    ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app")
      ? origin
      : "https://www.leadgreenfellowship.com";

  const headers: Record<string, string> = {
    "Access-Control-Allow-Origin": allowOrigin,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store, private",
  };
  if (isSensitiveGet) {
    headers["Referrer-Policy"] = "no-referrer";
  }
  return headers;
}

function isAllowedCaller(req: Request): boolean {
  const origin = (req.headers.get("origin") || "").toLowerCase();
  const referer = (req.headers.get("referer") || "").toLowerCase();
  if (!origin && !referer) return true;
  const allowedHosts = [
    "leadgreenfellowship.com",
    "leadgreen-fellowship.web.app",
    "leadgreen-fellowship.firebaseapp.com",
    ".vercel.app",
    "localhost",
    "127.0.0.1",
  ];
  const matches = (value: string) => allowedHosts.some((h) => value.includes(h));
  return Boolean((origin && matches(origin)) || (referer && matches(referer)));
}

function resolvePortalBaseUrl(req: Request): string {
  const configured = (process.env.NEXT_PUBLIC_PORTAL_BASE_URL || "").trim();
  const origin = (req.headers.get("origin") || "").trim();
  if (
    origin &&
    (ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app"))
  ) {
    return origin.replace(/\/$/, "");
  }
  if (configured) {
    return configured.replace(/\/$/, "");
  }
  return "https://www.leadgreenfellowship.com";
}

function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

function sanitizeFields(
  raw: unknown
): Record<string, boolean | string | string[]> {
  const clean: Record<string, boolean | string | string[]> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return clean;
  }

  const input = raw as Record<string, unknown>;
  for (const [key, value] of Object.entries(input)) {
    if (key === "headshotDataUrl") continue; // Strictly localStorage-only

    if (ALLOWED_BOOL_FIELDS.has(key)) {
      clean[key] = Boolean(value);
      continue;
    }

    if (ALLOWED_STRING_FIELDS.has(key)) {
      if (typeof value === "string") {
        clean[key] = value.slice(0, key === "headshotFileName" ? 180 : 4000);
      } else if (typeof value === "number" && Number.isFinite(value)) {
        clean[key] = String(value).slice(0, 32);
      }
      continue;
    }

    if (ALLOWED_ARRAY_FIELDS.has(key) && Array.isArray(value)) {
      clean[key] = value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().slice(0, 160))
        .filter(Boolean)
        .slice(0, 80);
    }
  }

  return clean;
}

/* ----------------------------------------------------------------------------
 * Firestore REST Value Encoding / Decoding (Zero Client SDK Cold-Start Cost)
 * -------------------------------------------------------------------------- */

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function encodeValue(val: boolean | string | string[]): FirestoreValue {
  if (typeof val === "boolean") {
    return { booleanValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => ({ stringValue: item })),
      },
    };
  }
  return { stringValue: val };
}

function decodeValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("timestampValue" in val) return val.timestampValue;
  if ("arrayValue" in val) {
    return (val.arrayValue.values || [])
      .map((item) => decodeValue(item))
      .filter((item): item is string => typeof item === "string");
  }
  if ("mapValue" in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return undefined;
}

function draftDocUrl(tokenHash: string): string {
  return `${FIRESTORE_BASE}/${DRAFTS_COLLECTION}/${tokenHash}?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
}

async function commitDraftWithServerTimestamp(params: {
  tokenHash: string;
  currentStep: number;
  abandonedDraftId: string;
  email: string;
  fields: Record<string, boolean | string | string[]>;
  expiresAtIso: string;
}): Promise<{ ok: true } | { ok: false; status: number; code: string; error: string }> {
  const encodedFieldsMap: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(params.fields)) {
    encodedFieldsMap[k] = encodeValue(v);
  }

  const commitUrl = `${FIRESTORE_BASE}:commit?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
  const docName = `projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/${DRAFTS_COLLECTION}/${params.tokenHash}`;

  const body = {
    writes: [
      {
        update: {
          name: docName,
          fields: {
            version: { integerValue: "1" },
            cohort: { stringValue: "Cohort V" },
            currentStep: { integerValue: String(params.currentStep) },
            abandonedDraftId: { stringValue: params.abandonedDraftId },
            email: { stringValue: params.email },
            fields: { mapValue: { fields: encodedFieldsMap } },
            expiresAt: { timestampValue: params.expiresAtIso },
          },
        },
        updateTransforms: [
          {
            fieldPath: "updatedAt",
            setToServerValue: "REQUEST_TIME",
          },
        ],
      },
    ],
  };

  let res: Response;
  try {
    res = await fetch(commitUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
  } catch (err) {
    return {
      ok: false,
      status: 502,
      code: "FIRESTORE_NETWORK_ERROR",
      error:
        err instanceof Error
          ? err.message
          : "Unable to reach cloud draft storage right now.",
    };
  }

  if (res.ok) {
    return { ok: true };
  }

  const errJson = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; status?: string };
  };
  const statusText = errJson.error?.status || "";
  if (res.status === 403 || statusText === "PERMISSION_DENIED") {
    return {
      ok: false,
      status: 503,
      code: "DRAFT_RULES_PENDING",
      error:
        "Cloud resume links are awaiting Firestore rules deployment. Your draft remains saved on this device.",
    };
  }

  return {
    ok: false,
    status: 502,
    code: "FIRESTORE_WRITE_FAILED",
    error: errJson.error?.message || `Cloud draft save failed (HTTP ${res.status}).`,
  };
}

/* ----------------------------------------------------------------------------
 * Outbound Email Chain: Resend -> Gmail SMTP -> Copy-Link Fallback
 * -------------------------------------------------------------------------- */

async function dispatchResumeEmail(params: {
  to: string;
  firstName: string;
  currentStep: number;
  resumeUrl: string;
}): Promise<{ emailSent: boolean; emailMode: "resend" | "gmail" | "copy_link"; emailError?: string }> {
  const rendered = buildApplicationDraftResumeEmail({
    firstName: params.firstName,
    cohort: "Cohort V",
    currentStep: params.currentStep,
    totalSteps: 8,
    resumeUrl: params.resumeUrl,
    expiresInDays: DRAFT_TTL_DAYS,
  });

  // 1. Try Resend ONLY when RESEND_API_KEY is actually set (never trust dry-run)
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  if (resendKey) {
    try {
      const resend = new Resend(resendKey);
      const from =
        process.env.EMAIL_FROM ||
        "LeadGreen Fellowship <noreply@leadgreenfellowship.com>";
      const replyTo =
        process.env.EMAIL_REPLY_TO || "support@leadgreenfellowship.com";

      const { error } = await resend.emails.send({
        from,
        to: [params.to],
        replyTo,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });

      if (!error) {
        return { emailSent: true, emailMode: "resend" };
      }
      console.warn("Draft resume email Resend error:", error.message);
    } catch (err) {
      console.warn(
        "Draft resume email Resend exception:",
        err instanceof Error ? err.message : err
      );
    }
  }

  // 2. Fallback to Gmail SMTP (reusing env vars from /api/send-mission-email)
  const gmailUser = (process.env.GMAIL_USER || "").trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || "")
    .replace(/\s+/g, "")
    .trim();
  if (gmailUser && gmailAppPassword) {
    try {
      const fromName = (
        process.env.GMAIL_FROM_NAME || "LeadGreen Fellowship"
      ).trim();
      const replyTo = (
        process.env.GMAIL_REPLY_TO || "support@leadgreenfellowship.com"
      ).trim();

      const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
          user: gmailUser,
          pass: gmailAppPassword,
        },
      });

      await transporter.sendMail({
        from: `"${fromName}" <${gmailUser}>`,
        to: params.to,
        replyTo,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });

      return { emailSent: true, emailMode: "gmail" };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Gmail SMTP dispatch failed.";
      console.warn("Draft resume email Gmail error:", message);
      return { emailSent: false, emailMode: "copy_link", emailError: message };
    }
  }

  // 3. Copy-link fallback when neither email provider is configured
  return { emailSent: false, emailMode: "copy_link" };
}

/* ----------------------------------------------------------------------------
 * Route Handlers
 * -------------------------------------------------------------------------- */

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 200, headers: baseHeaders(req) });
}

export async function GET(req: Request) {
  const headers = baseHeaders(req, true);
  if (!isAllowedCaller(req)) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Forbidden origin." },
      { status: 403, headers }
    );
  }

  const url = new URL(req.url);
  const rawToken = (url.searchParams.get("token") || "").trim();
  if (!TOKEN_PATTERN.test(rawToken)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_TOKEN", error: "Invalid resume link token." },
      { status: 400, headers }
    );
  }

  const tokenHash = hashToken(rawToken);

  // Primary: Supabase Postgres (no daily read/write caps)
  if (isSupabaseAdminConfigured()) {
    try {
      const sbRes = await supabaseRest(
        `application_drafts?token_hash=eq.${encodeURIComponent(tokenHash)}&select=*&limit=1`
      );
      if (sbRes.ok) {
        const rows = (await sbRes.json()) as Array<{
          cohort?: string;
          current_step?: number;
          abandoned_draft_id?: string;
          email?: string;
          fields?: Record<string, unknown>;
          updated_at?: string;
          expires_at?: string;
        }>;
        if (rows.length > 0) {
          const row = rows[0];
          if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
            return NextResponse.json(
              {
                ok: false,
                code: "DRAFT_EXPIRED",
                error: "This resume link has expired. Please start a fresh application.",
              },
              { status: 404, headers }
            );
          }
          return NextResponse.json(
            {
              ok: true,
              draft: {
                cohort: row.cohort || "Cohort V",
                currentStep: Math.min(8, Math.max(1, Math.round(row.current_step || 1))),
                abandonedDraftId: row.abandoned_draft_id || "",
                email: row.email || "",
                fields: sanitizeFields(row.fields),
                updatedAt: row.updated_at || "",
                expiresAt: row.expires_at || "",
              },
            },
            { status: 200, headers }
          );
        }
      }
    } catch {
      // Fall through to legacy Firestore lookup for links created before migration
    }
  }

  let res: Response;
  try {
    res = await fetch(draftDocUrl(tokenHash), {
      method: "GET",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "FIRESTORE_NETWORK_ERROR",
        error: "Unable to load saved draft right now. Please try again.",
      },
      { status: 502, headers }
    );
  }

  if (res.status === 404 || res.status === 403) {
    return NextResponse.json(
      {
        ok: false,
        code: "DRAFT_NOT_FOUND",
        error: "This resume link has expired or could not be found.",
      },
      { status: 404, headers }
    );
  }

  if (!res.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: "FIRESTORE_READ_FAILED",
        error: "Unable to retrieve saved draft.",
      },
      { status: 502, headers }
    );
  }

  const docJson = (await res.json().catch(() => ({}))) as {
    fields?: Record<string, FirestoreValue>;
    updateTime?: string;
  };
  const docFields = docJson.fields || {};
  const currentStepRaw = Number(decodeValue(docFields.currentStep) || 1);
  const currentStep = Math.min(8, Math.max(1, Math.round(currentStepRaw || 1)));
  const abandonedDraftId = String(decodeValue(docFields.abandonedDraftId) || "");
  const email = String(decodeValue(docFields.email) || "");
  const savedFieldsRaw = decodeValue(docFields.fields);
  const fields = sanitizeFields(savedFieldsRaw);
  const updatedAt = String(
    decodeValue(docFields.updatedAt) || docJson.updateTime || ""
  );
  const expiresAt = String(decodeValue(docFields.expiresAt) || "");

  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    return NextResponse.json(
      {
        ok: false,
        code: "DRAFT_EXPIRED",
        error: "This resume link has expired. Please start a fresh application.",
      },
      { status: 404, headers }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      draft: {
        cohort: "Cohort V",
        currentStep,
        abandonedDraftId,
        email,
        fields,
        updatedAt,
        expiresAt,
      },
    },
    { status: 200, headers }
  );
}

export async function POST(req: Request) {
  const headers = baseHeaders(req);
  if (!isAllowedCaller(req)) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Forbidden origin." },
      { status: 403, headers }
    );
  }

  const rawText = await req.text().catch(() => "");
  if (!rawText) {
    return NextResponse.json(
      { ok: false, code: "EMPTY_BODY", error: "Request body is required." },
      { status: 400, headers }
    );
  }
  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        code: "PAYLOAD_TOO_LARGE",
        error: "Draft payload is too large. Photos are stored on your device only.",
      },
      { status: 413, headers }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", error: "Request body must be valid JSON." },
      { status: 400, headers }
    );
  }

  const sendEmail = Boolean(body.sendEmail);
  const incomingToken =
    typeof body.token === "string" ? body.token.trim() : "";

  if (incomingToken && !TOKEN_PATTERN.test(incomingToken)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_TOKEN", error: "Invalid draft token format." },
      { status: 400, headers }
    );
  }

  const rawEmail =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (rawEmail && (rawEmail.length > 160 || !EMAIL_PATTERN.test(rawEmail))) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_EMAIL",
        error: "Please enter a valid email address.",
      },
      { status: 400, headers }
    );
  }
  if (sendEmail && !rawEmail) {
    return NextResponse.json(
      {
        ok: false,
        code: "EMAIL_REQUIRED",
        error: "Enter your email address so we can send your resume link.",
      },
      { status: 400, headers }
    );
  }

  const stepNum = Number(body.currentStep ?? 1);
  const currentStep = Number.isFinite(stepNum)
    ? Math.min(8, Math.max(1, Math.round(stepNum)))
    : 1;

  const abandonedDraftId =
    typeof body.abandonedDraftId === "string"
      ? body.abandonedDraftId.trim().slice(0, 128)
      : "";

  const fields = sanitizeFields(body.fields);
  if (rawEmail && !fields.email) {
    fields.email = rawEmail;
  }

  const rawToken = incomingToken || generateToken();
  const tokenHash = hashToken(rawToken);
  const expiresAtIso = new Date(
    Date.now() + DRAFT_TTL_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  let saved:
    | { ok: true }
    | { ok: false; status: number; code: string; error: string };

  if (isSupabaseAdminConfigured()) {
    try {
      const sbRes = await supabaseRest("application_drafts?on_conflict=token_hash", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: {
          token_hash: tokenHash,
          version: 1,
          cohort: "Cohort V",
          current_step: currentStep,
          abandoned_draft_id: abandonedDraftId,
          email: rawEmail,
          fields,
          updated_at: new Date().toISOString(),
          expires_at: expiresAtIso,
        },
      });
      if (sbRes.ok) {
        saved = { ok: true };
      } else {
        const txt = await sbRes.text().catch(() => "");
        saved = {
          ok: false,
          status: 502,
          code: "SUPABASE_WRITE_FAILED",
          error: `Cloud draft save failed (HTTP ${sbRes.status}): ${txt.slice(0, 140)}`,
        };
      }
    } catch (err) {
      saved = {
        ok: false,
        status: 502,
        code: "SUPABASE_NETWORK_ERROR",
        error: err instanceof Error ? err.message : "Cloud draft storage unreachable.",
      };
    }
  } else {
    saved = await commitDraftWithServerTimestamp({
      tokenHash,
      currentStep,
      abandonedDraftId,
      email: rawEmail,
      fields,
      expiresAtIso,
    });
  }

  if (!saved.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: saved.code,
        localOnly: saved.code === "DRAFT_RULES_PENDING",
        error: saved.error,
      },
      { status: saved.status, headers }
    );
  }

  const portalBase = resolvePortalBaseUrl(req);
  const resumeUrl = `${portalBase}/apply?draft=${encodeURIComponent(rawToken)}`;

  let emailSent = false;
  let emailMode: "none" | "resend" | "gmail" | "copy_link" | "cooldown" = "none";
  let emailError: string | undefined;

  if (sendEmail && rawEmail) {
    const ip = (
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown"
    )
      .split(",")[0]
      .trim();
    const cooldownKey = `${ip}|${rawEmail}`;
    const lastSentAt = recentEmailCooldown.get(cooldownKey) || 0;
    const now = Date.now();

    if (recentEmailCooldown.size > 500) {
      for (const [key, ts] of recentEmailCooldown.entries()) {
        if (now - ts > EMAIL_COOLDOWN_MS * 4) {
          recentEmailCooldown.delete(key);
        }
      }
    }

    if (now - lastSentAt < EMAIL_COOLDOWN_MS) {
      emailSent = false;
      emailMode = "cooldown";
    } else {
      const fullName =
        typeof fields.fullName === "string" ? fields.fullName.trim() : "";
      const firstName = fullName.split(/\s+/)[0] || "";
      const dispatch = await dispatchResumeEmail({
        to: rawEmail,
        firstName,
        currentStep,
        resumeUrl,
      });
      emailSent = dispatch.emailSent;
      emailMode = dispatch.emailMode;
      emailError = dispatch.emailError;
      if (dispatch.emailSent) {
        recentEmailCooldown.set(cooldownKey, now);
      }
    }
  }

  return NextResponse.json(
    {
      ok: true,
      draftSaved: true,
      token: rawToken,
      resumeUrl,
      expiresAt: expiresAtIso,
      emailSent,
      emailMode,
      ...(emailError ? { emailError } : {}),
    },
    { status: 200, headers }
  );
}

export async function DELETE(req: Request) {
  const headers = baseHeaders(req);
  if (!isAllowedCaller(req)) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Forbidden origin." },
      { status: 403, headers }
    );
  }

  const url = new URL(req.url);
  const rawToken = (url.searchParams.get("token") || "").trim();
  if (!TOKEN_PATTERN.test(rawToken)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_TOKEN", error: "Invalid draft token." },
      { status: 400, headers }
    );
  }

  const tokenHash = hashToken(rawToken);
  if (isSupabaseAdminConfigured()) {
    await supabaseRest(
      `application_drafts?token_hash=eq.${encodeURIComponent(tokenHash)}`,
      { method: "DELETE" }
    ).catch(() => {});
  }
  try {
    await fetch(draftDocUrl(tokenHash), {
      method: "DELETE",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Best-effort cleanup; never block caller
  }

  return NextResponse.json({ ok: true }, { status: 200, headers });
}
