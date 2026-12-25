import { NextResponse } from "next/server";
import certificateIndex from "@/data/certificate-index.json";

export const runtime = "nodejs";

/* ============================================================================
 * LeadGreen Fellowship — Certificate Verification Index (Zero Firestore Reads)
 *
 * Serves lookup matches from a build-time index (`src/data/certificate-index.json`,
 * refreshed by `scripts/refresh-snapshots.mjs`) instead of scanning the whole
 * `certificate_payments` collection (~169 docs) on every portal verification.
 *
 * - The index lives server-side only (never in /public); keys are SHA-256 hashes.
 * - Returns `match: null` on misses so the portal falls through to the legacy
 *   live Firestore lookup (new payments appear there first, then in the index
 *   after the next refresh).
 * - Responses are `no-store` so PII (matched email) is never cached publicly.
 * ========================================================================== */

interface IndexRecord {
  docId?: string;
  fullName?: string;
  email?: string;
  paymentReference?: string;
  amount?: number;
  currency?: string;
  cohort?: string;
  status?: string;
  paidAt?: string;
}

interface CertificateIndexFile {
  version?: number;
  generatedAt?: string;
  source?: string;
  count?: number;
  keys?: Record<string, IndexRecord[]>;
}

const INDEX = certificateIndex as CertificateIndexFile;
const KEY_PATTERN = /^[a-f0-9]{64}$/;
const MAX_KEYS = 4;

function noStoreHeaders(): HeadersInit {
  return {
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
  };
}

function isPaid(record: IndexRecord): boolean {
  const status = String(record.status || "").trim().toLowerCase();
  return status === "paid" || status === "successful";
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawKeys = (url.searchParams.get("keys") || "").trim();

  if (!rawKeys) {
    return NextResponse.json(
      { ok: false, code: "KEYS_REQUIRED", error: "Provide one or more lookup keys." },
      { status: 400, headers: noStoreHeaders() }
    );
  }

  const lookupKeys = rawKeys
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);

  if (!lookupKeys.length || lookupKeys.length > MAX_KEYS) {
    return NextResponse.json(
      { ok: false, code: "INVALID_KEYS", error: "Invalid lookup key list." },
      { status: 400, headers: noStoreHeaders() }
    );
  }

  if (!lookupKeys.every((k) => KEY_PATTERN.test(k))) {
    return NextResponse.json(
      { ok: false, code: "INVALID_KEYS", error: "Invalid lookup key format." },
      { status: 400, headers: noStoreHeaders() }
    );
  }

  const keysMap = INDEX?.keys && typeof INDEX.keys === "object" ? INDEX.keys : {};

  for (const key of lookupKeys) {
    const bucket = keysMap[key];
    if (!Array.isArray(bucket)) continue;
    for (const record of bucket) {
      if (!record || !isPaid(record)) continue;
      const fullName = String(record.fullName || "").replace(/\s+/g, " ").trim();
      if (!fullName) continue;

      return NextResponse.json(
        {
          ok: true,
          match: {
            docId: record.docId ? String(record.docId) : null,
            fullName,
            email: String(record.email || "").trim().toLowerCase(),
            paymentReference: String(record.paymentReference || "").trim(),
            amount: Number(record.amount) || 0,
            currency: String(record.currency || "").trim(),
            cohort: String(record.cohort || "Cohort IV").trim(),
            status: "paid",
            paidAt: String(record.paidAt || "").trim(),
          },
        },
        { status: 200, headers: noStoreHeaders() }
      );
    }
  }

  return NextResponse.json(
    { ok: true, match: null, indexedAt: INDEX?.generatedAt || null },
    { status: 200, headers: noStoreHeaders() }
  );
}
