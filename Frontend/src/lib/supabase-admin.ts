/* ============================================================================
 * LeadGreen Fellowship — Server-Side Supabase PostgREST Client & Auth Helpers
 * Strictly server-only (Node.js runtime). Never import in browser bundles.
 * Supports both modern `sb_secret_*` keys and legacy `service_role` JWT keys.
 * ========================================================================== */

const DEFAULT_SUPABASE_URL = "https://dvjvhsvpsisfebonzgpr.supabase.co";
const FIREBASE_WEB_API_KEY =
  process.env.FIREBASE_WEB_API_KEY ||
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
  "AIzaSyA5lPT8Fyp265fvebWq4BelNE0dYxuWvCE";

export const ALLOWED_ORIGINS = new Set([
  "https://www.leadgreenfellowship.com",
  "https://leadgreenfellowship.com",
  "https://leadgreen-fellowship.web.app",
  "https://leadgreen-fellowship.firebaseapp.com",
  "http://localhost:3000",
  "http://localhost:5000",
  "http://127.0.0.1:5500",
]);

export function getSupabaseUrl(): string {
  return (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/$/, "");
}

export function getSupabaseSecretKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseSecretKey());
}

export function corsHeaders(req: Request, methods = "GET, POST, PATCH, DELETE, OPTIONS"): HeadersInit {
  const origin = req.headers.get("origin") || "";
  const allowOrigin =
    ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app")
      ? origin
      : "https://www.leadgreenfellowship.com";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    Vary: "Origin",
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Cache-Control": "no-store, private",
  };
}

export function isAllowedCaller(req: Request): boolean {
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

export async function verifyFirebaseAdminToken(
  req: Request
): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.get("authorization") || "";
  const idToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!idToken) return null;

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(10_000),
      }
    );
    const data = (await verifyRes.json().catch(() => ({}))) as {
      users?: Array<{ localId: string; email?: string; disabled?: boolean }>;
    };
    if (!verifyRes.ok || !Array.isArray(data.users) || data.users.length === 0) {
      return null;
    }
    const user = data.users[0];
    if (user.disabled) return null;
    return {
      uid: user.localId,
      email: user.email || "",
    };
  } catch {
    return null;
  }
}

export async function supabaseRest(
  pathAndQuery: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    prefer?: string;
    timeoutMs?: number;
  } = {}
): Promise<Response> {
  const url = getSupabaseUrl();
  const key = getSupabaseSecretKey();
  if (!url || !key) {
    throw new Error("SUPABASE_SECRET_KEY is not configured.");
  }

  const headers: Record<string, string> = {
    apikey: key,
    Accept: "application/json",
  };
  // Legacy JWT keys (`eyJ...`) require Authorization: Bearer;
  // modern opaque `sb_secret_*` keys are sent via `apikey` only so PostgREST does not reject non-JWT Bearer headers.
  if (!key.startsWith("sb_")) {
    headers["Authorization"] = `Bearer ${key}`;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.prefer) {
    headers["Prefer"] = options.prefer;
  }

  return fetch(`${url}/rest/v1/${pathAndQuery.replace(/^\//, "")}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(options.timeoutMs || 15_000),
  });
}
