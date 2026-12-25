#!/usr/bin/env node
/**
 * LeadGreen snapshot refresher
 * ---------------------------------------------------------------------------
 * Pulls the public alumni directory (`alumni`) and the paid-certificate
 * registry (`certificate_payments`) from Firestore over the REST API and
 * writes two static JSON snapshots that the portals can load from the CDN:
 *
 *   public/data/alumni.json            <- alumni collection
 *   src/data/certificate-index.json    <- certificate_payments (paid only)
 *
 * Usage (from `LeadGreen V1/Frontend`):
 *   node scripts/refresh-snapshots.mjs
 *   node scripts/refresh-snapshots.mjs --alumni-only
 *   node scripts/refresh-snapshots.mjs --certs-only
 *
 * Requirements: Node 18+ (global fetch), ESM, zero npm dependencies.
 *
 * Environment (optional — the web API key below is already public in this repo):
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID   default: leadgreen-fellowship
 *   NEXT_PUBLIC_FIREBASE_API_KEY / FIREBASE_WEB_API_KEY
 *
 * Fail-safe: nothing is overwritten unless EVERY required fetch succeeds and
 * produces a non-empty snapshot. Output is written to `*.tmp` next to the
 * target and renamed into place only after both payloads are built.
 *
 * Shared lookup-key contract (must match the certificate portal exactly):
 *   normalizeCertEmail(v) = String(v||'').trim().toLowerCase()
 *   normalizeCertName(v)  = String(v||'').normalize('NFD')
 *                             .replace(/[\u0300-\u036f]/g, '')
 *                             .toLowerCase()
 *                             .replace(/[^a-z0-9]+/g, ' ')
 *                             .trim()
 *   email key = sha256('leadgreen-cert-v1|email|' + normalizeCertEmail(email))
 *   name key  = sha256('leadgreen-cert-v1|name|'  + normalizeCertName(fullName))
 *   (lowercase hex digests)
 */

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/* ========================================================================== */
/*  Paths & configuration                                                     */
/* ========================================================================== */

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const FRONTEND_ROOT = resolve(__dirname, "..");

const ALUMNI_PATH = resolve(FRONTEND_ROOT, "public", "data", "alumni.json");
const CERT_INDEX_PATH = resolve(FRONTEND_ROOT, "src", "data", "certificate-index.json");

/**
 * Minimal `.env.local` / `.env` loader (no dotenv dependency).
 * Existing process.env values always win; nothing is ever logged.
 */
function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  let text;
  try {
    text = readFileSync(filePath, "utf8");
  } catch {
    return;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const key = match[1];
    if (process.env[key] !== undefined) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvFile(resolve(FRONTEND_ROOT, ".env.local"));
loadEnvFile(resolve(FRONTEND_ROOT, ".env"));

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "leadgreen-fellowship";
const API_KEY =
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
  process.env.FIREBASE_WEB_API_KEY ||
  "AIzaSyA5lPT8Fyp265fvebWq4BelNE0dYxuWvCE";

const REST_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

const PAGE_SIZE = 300;
const MAX_PAGES = 30; // hard loop guard (covers 9,000 docs per collection)
const REQUEST_TIMEOUT_MS = 20_000;

const ALUMNI_FIELD_MASK = ["name", "fullName", "cohort", "photoURL", "isPublic", "importedAt"];

const SNAPSHOT_VERSION = 1;
const CERT_HASH_PREFIX = "leadgreen-cert-v1";

/* ========================================================================== */
/*  Shared normalization + hashing (must match the portal client-side code)   */
/* ========================================================================== */

function normalizeCertEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeCertName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function sha256Hex(input) {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

function emailLookupKey(email) {
  return sha256Hex(`${CERT_HASH_PREFIX}|email|${normalizeCertEmail(email)}`);
}

function nameLookupKey(fullName) {
  return sha256Hex(`${CERT_HASH_PREFIX}|name|${normalizeCertName(fullName)}`);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function collapseWhitespace(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
}

function firstNonEmptyString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

/** Coerce a Firestore date-ish value (RFC3339 string from timestampValue, string, or epoch ms) to a string. */
function toDateString(value) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }
  return "";
}

/* ========================================================================== */
/*  Errors & redaction                                                        */
/* ========================================================================== */

class SnapshotError extends Error {
  constructor(message, { quota = false, usage = false } = {}) {
    super(message);
    this.name = "SnapshotError";
    this.quota = quota;
    this.usage = usage;
  }
}

/** Never let the API key leak into logs, even if an upstream error echoes the request URL. */
function redact(text) {
  let out = String(text == null ? "" : text);
  if (API_KEY) out = out.split(API_KEY).join("[redacted-api-key]");
  return out;
}

/* ========================================================================== */
/*  Firestore REST value decoding                                             */
/* ========================================================================== */

function decodeValue(value) {
  if (!value || typeof value !== "object") return null;

  if ("stringValue" in value) return String(value.stringValue ?? "");
  if ("integerValue" in value) {
    const parsed = Number(value.integerValue);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if ("doubleValue" in value) {
    const parsed = Number(value.doubleValue);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if ("booleanValue" in value) return Boolean(value.booleanValue);
  if ("timestampValue" in value) return String(value.timestampValue ?? "");
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) {
    const values = value.arrayValue && Array.isArray(value.arrayValue.values) ? value.arrayValue.values : [];
    return values.map((entry) => decodeValue(entry));
  }
  if ("mapValue" in value) {
    return decodeFields(value.mapValue ? value.mapValue.fields : null);
  }
  // Less common types, decoded best-effort so nothing silently disappears.
  if ("referenceValue" in value) return String(value.referenceValue ?? "");
  if ("bytesValue" in value) return String(value.bytesValue ?? "");
  return null;
}

function decodeFields(fields) {
  const out = {};
  if (!fields || typeof fields !== "object") return out;
  for (const [key, raw] of Object.entries(fields)) {
    out[key] = decodeValue(raw);
  }
  return out;
}

function extractDocId(doc) {
  const fullName = typeof doc?.name === "string" ? doc.name : "";
  const rawId = fullName.split("/").filter(Boolean).pop() || "";
  try {
    return decodeURIComponent(rawId);
  } catch {
    return rawId;
  }
}

/* ========================================================================== */
/*  Firestore REST transport                                                  */
/* ========================================================================== */

async function fetchFirestorePage(url, label) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
  } catch (error) {
    const cause = error?.cause?.code || error?.cause?.message || error?.name || "network error";
    throw new SnapshotError(`${label}: network error (${robustMessage(error)}; cause: ${cause})`);
  } finally {
    clearTimeout(timer);
  }

  let bodyText = "";
  try {
    bodyText = await response.text();
  } catch {
    bodyText = "";
  }

  let body = null;
  if (bodyText) {
    try {
      body = JSON.parse(bodyText);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const errorInfo = body && typeof body === "object" && body.error ? body.error : {};
    const status = String(errorInfo.status || "").trim();
    const detail = String(errorInfo.message || "").slice(0, 240);
    const quota = response.status === 429 || status === "RESOURCE_EXHAUSTED";
    const parts = [`HTTP ${response.status}`];
    if (status) parts.push(status);
    if (detail) parts.push(detail);
    throw new SnapshotError(`${label}: ${parts.join(" — ")}`, { quota });
  }

  if (!body || typeof body !== "object") {
    throw new SnapshotError(`${label}: unexpected non-JSON response body`);
  }

  // Some gateways return 200 with an error envelope — treat it as a failure.
  if (body.error && typeof body.error === "object") {
    const status = String(body.error.status || "").trim();
    const quota = status === "RESOURCE_EXHAUSTED";
    throw new SnapshotError(
      `${label}: ${status || "API error"} — ${String(body.error.message || "").slice(0, 240)}`,
      { quota }
    );
  }

  return body;
}

async function listCollection({ collection, label, maskFieldPaths = [] }) {
  const docs = [];
  let pageToken = "";

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const params = new URLSearchParams();
    params.set("pageSize", String(PAGE_SIZE));
    params.set("key", API_KEY);
    for (const fieldPath of maskFieldPaths) params.append("mask.fieldPaths", fieldPath);
    if (pageToken) params.set("pageToken", pageToken);

    const url = `${REST_BASE}/${collection}?${params.toString()}`;
    const body = await fetchFirestorePage(url, `${label} (page ${page})`);

    const batch = Array.isArray(body.documents) ? body.documents : [];
    docs.push(...batch);

    const nextToken = typeof body.nextPageToken === "string" ? body.nextPageToken : "";
    if (!nextToken) {
      pageToken = "";
      break;
    }
    pageToken = nextToken;

    if (page === MAX_PAGES) {
      throw new SnapshotError(
        `${label}: pagination exceeded the ${MAX_PAGES}-page safety guard (nextPageToken still present)`
      );
    }
  }

  return docs;
}

function robustMessage(error) {
  if (error instanceof Error) return error.message || error.name;
  return String(error);
}

/* ========================================================================== */
/*  Snapshot builders                                                         */
/* ========================================================================== */

async function buildAlumniSnapshot(generatedAt) {
  const docs = await listCollection({
    collection: "alumni",
    label: "alumni",
    maskFieldPaths: ALUMNI_FIELD_MASK,
  });

  if (docs.length === 0) {
    throw new SnapshotError(
      "alumni: Firestore returned 0 documents — refusing to overwrite the alumni snapshot with an empty result"
    );
  }

  const records = [];
  for (const doc of docs) {
    const f = decodeFields(doc.fields);
    if (f.isPublic === false) continue; // explicitly private

    const rawName = typeof f.name === "string" && f.name.trim() ? f.name : f.fullName;
    const name = collapseWhitespace(rawName);
    if (!name) continue;

    records.push({
      name,
      cohort: typeof f.cohort === "string" ? collapseWhitespace(f.cohort) : "",
      photoURL: typeof f.photoURL === "string" ? f.photoURL.trim() : "",
      importedAt: toDateString(f.importedAt),
    });
  }

  if (records.length === 0) {
    throw new SnapshotError(
      "alumni: 0 public, named records after filtering — refusing to overwrite the alumni snapshot with an empty result"
    );
  }

  return {
    version: SNAPSHOT_VERSION,
    generatedAt,
    source: "firestore",
    count: records.length,
    records,
  };
}

async function buildCertificateIndex(generatedAt) {
  const docs = await listCollection({
    collection: "certificate_payments",
    label: "certificate_payments",
  });

  if (docs.length === 0) {
    throw new SnapshotError(
      "certificate_payments: Firestore returned 0 documents — refusing to overwrite the certificate index with an empty result"
    );
  }

  /** @type {Map<string, Array<Record<string, unknown>>>} */
  const keyMap = new Map();
  let recordCount = 0;

  const addToKey = (key, record, dedupeId) => {
    let bucket = keyMap.get(key);
    if (!bucket) {
      bucket = [];
      keyMap.set(key, bucket);
    }
    if (bucket.some((existing) => `${existing.docId}|${existing.email}` === dedupeId)) return;
    bucket.push(record);
  };

  for (const doc of docs) {
    const docId = extractDocId(doc);
    if (!docId) continue;
    if (/^GLOBAL_LAYOUT/i.test(docId)) continue; // layout/config docs, never payment records

    const f = decodeFields(doc.fields);

    const status = String(f.status ?? "").trim().toLowerCase();
    if (status !== "paid" && status !== "successful") continue;

    const rawEmail = normalizeCertEmail(f.email);
    const emailValid = isValidEmail(rawEmail);
    const fullName = collapseWhitespace(f.fullName ?? f.name ?? "");
    if (!emailValid && !fullName) continue; // nothing searchable

    const amountNumber = Number(f.amountPaid ?? f.amount ?? 0);
    const amount = Number.isFinite(amountNumber) ? amountNumber : 0;

    const record = {
      docId,
      fullName,
      email: emailValid ? rawEmail : "",
      paymentReference: firstNonEmptyString(f.paymentReference, f.reference) || docId,
      amount,
      currency: firstNonEmptyString(f.currency).toUpperCase() || "USD",
      cohort: collapseWhitespace(f.cohort) || "Cohort IV",
      status: "paid",
      paidAt: toDateString(f.paidAt ?? f.paidDate ?? f.transactionDate ?? f.date ?? ""),
    };

    recordCount += 1;
    const dedupeId = `${docId}|${record.email}`;

    if (emailValid) addToKey(emailLookupKey(rawEmail), record, dedupeId);
    if (normalizeCertName(fullName)) addToKey(nameLookupKey(fullName), record, dedupeId);
  }

  if (recordCount === 0 || keyMap.size === 0) {
    throw new SnapshotError(
      `certificate_payments: 0 paid certificate records found across ${docs.length} documents — refusing to overwrite the certificate index with an empty result`
    );
  }

  // Stable key ordering keeps snapshot diffs readable.
  const keys = {};
  for (const key of [...keyMap.keys()].sort()) keys[key] = keyMap.get(key);

  return {
    version: SNAPSHOT_VERSION,
    generatedAt,
    source: "firestore",
    count: recordCount,
    keys,
  };
}

/* ========================================================================== */
/*  Atomic file writes                                                        */
/* ========================================================================== */

function writeJsonAtomic(filePath, payload) {
  const tmpPath = `${filePath}.tmp`;
  const json = `${JSON.stringify(payload, null, 2)}\n`;
  mkdirSync(dirname(filePath), { recursive: true });
  try {
    writeFileSync(tmpPath, json, "utf8");
    renameSync(tmpPath, filePath);
  } catch (error) {
    try {
      if (existsSync(tmpPath)) unlinkSync(tmpPath);
    } catch {
      /* best-effort temp cleanup */
    }
    throw error;
  }
}

/* ========================================================================== */
/*  CLI                                                                       */
/* ========================================================================== */

function parseArgs(argv) {
  const known = new Set(["--alumni-only", "--certs-only"]);
  const unknown = argv.filter((arg) => !known.has(arg));
  if (unknown.length > 0) {
    throw new SnapshotError(`unknown argument(s): ${unknown.join(", ")}. Supported: --alumni-only, --certs-only`, {
      usage: true,
    });
  }
  const alumniOnly = argv.includes("--alumni-only");
  const certsOnly = argv.includes("--certs-only");
  if (alumniOnly && certsOnly) {
    throw new SnapshotError("--alumni-only and --certs-only cannot be combined; omit both to refresh everything", {
      usage: true,
    });
  }
  return { alumni: !certsOnly, certs: !alumniOnly };
}

function relativeToFrontend(filePath) {
  return filePath.startsWith(FRONTEND_ROOT)
    ? filePath.slice(FRONTEND_ROOT.length).replace(/^[\\/]+/, "").replace(/\\/g, "/")
    : filePath;
}

async function main() {
  const targets = parseArgs(process.argv.slice(2));
  const generatedAt = new Date().toISOString();

  // Build BOTH payloads in memory before touching either file (fail-safe).
  const alumniPayload = targets.alumni ? await buildAlumniSnapshot(generatedAt) : null;
  const certPayload = targets.certs ? await buildCertificateIndex(generatedAt) : null;

  if (alumniPayload) writeJsonAtomic(ALUMNI_PATH, alumniPayload);
  if (certPayload) writeJsonAtomic(CERT_INDEX_PATH, certPayload);

  console.log(`LeadGreen snapshots refreshed (source: firestore, generatedAt: ${generatedAt})`);
  if (alumniPayload) {
    console.log(`  alumni:             ${alumniPayload.count} records -> ${relativeToFrontend(ALUMNI_PATH)}`);
  } else {
    console.log("  alumni:             skipped (--certs-only)");
  }
  if (certPayload) {
    const allKeys = Object.keys(certPayload.keys);
    console.log(
      `  certificate index:  ${certPayload.count} records, ${allKeys.length} keys -> ${relativeToFrontend(CERT_INDEX_PATH)}`
    );
  } else {
    console.log("  certificate index:  skipped (--alumni-only)");
  }
}

main().catch((error) => {
  const message = redact(robustMessage(error));
  const quota = Boolean(error && error.quota);
  const usage = Boolean(error && error.usage);

  console.error("");
  console.error("Snapshot refresh FAILED — existing snapshot files were left untouched.");
  console.error(`  Reason: ${message}`);
  if (usage) {
    console.error("  Usage: node scripts/refresh-snapshots.mjs [--alumni-only | --certs-only]");
  } else if (quota) {
    console.error(
      "  Firestore quota looks exhausted (HTTP 429 / RESOURCE_EXHAUSTED). The free-tier daily quota usually resets around 09:00 WAT (08:00 UTC) — re-run after the reset."
    );
  } else {
    console.error(
      "  If this is HTTP 429 / RESOURCE_EXHAUSTED, Firestore's daily read quota is exhausted; it usually resets around 09:00 WAT (08:00 UTC)."
    );
  }
  if (!usage) console.error("  Retry from `LeadGreen V1/Frontend`: node scripts/refresh-snapshots.mjs");
  console.error("");
  process.exitCode = 1;
});
