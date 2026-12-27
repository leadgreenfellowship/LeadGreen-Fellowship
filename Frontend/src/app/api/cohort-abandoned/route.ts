import { NextResponse } from "next/server";
import {
  corsHeaders,
  isAllowedCaller,
  isSupabaseAdminConfigured,
  supabaseRest,
} from "@/lib/supabase-admin";

export const runtime = "nodejs";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(val: unknown, maxLen = 160): string {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders(req, "POST, DELETE, OPTIONS"),
  });
}

export async function POST(req: Request) {
  const headers = corsHeaders(req, "POST, DELETE, OPTIONS");

  if (!isAllowedCaller(req)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin." }, { status: 403, headers });
  }
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { ok: false, code: "SUPABASE_NOT_CONFIGURED" },
      { status: 503, headers }
    );
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = str(body.email, 160).toLowerCase();
  if (!email || !EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ ok: false, error: "Valid email required." }, { status: 400, headers });
  }

  try {
    const res = await supabaseRest("cohort_abandoned_applications", {
      method: "POST",
      body: {
        cohort: str(body.cohort, 40) || "Cohort V",
        full_name: str(body.fullName, 160),
        email,
        whatsapp: str(body.whatsapp, 60),
        country: str(body.country, 120),
        city: str(body.city, 120),
      },
      prefer: "return=representation",
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return NextResponse.json({ ok: false, error: `HTTP ${res.status}: ${txt.slice(0, 140)}` }, { status: 500, headers });
    }
    const rows = (await res.json()) as Array<{ id: string }>;
    return NextResponse.json({ ok: true, id: rows[0]?.id || "" }, { status: 201, headers });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502, headers });
  }
}

export async function DELETE(req: Request) {
  const headers = corsHeaders(req, "POST, DELETE, OPTIONS");
  if (!isAllowedCaller(req)) {
    return NextResponse.json({ ok: false }, { status: 403, headers });
  }
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  const url = new URL(req.url);
  const id = (url.searchParams.get("id") || "").trim();
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ ok: false }, { status: 400, headers });
  }

  await supabaseRest(
    `cohort_abandoned_applications?id=eq.${encodeURIComponent(id)}`,
    { method: "DELETE" }
  ).catch(() => {});

  return NextResponse.json({ ok: true }, { status: 200, headers });
}
