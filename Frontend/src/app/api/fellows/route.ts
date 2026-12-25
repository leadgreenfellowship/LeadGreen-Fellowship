import { NextResponse } from "next/server";
import alumniSnapshot from "../../../../public/data/alumni.json";

export const runtime = "nodejs";

/* ============================================================================
 * LeadGreen Fellowship — Edge-Cached Public Fellows Directory API
 * Dramatically cuts Firestore daily read usage (>99% reduction) by caching
 * the public `alumni` directory at the Vercel Edge CDN for 1 hour with
 * 24-hour stale-while-revalidate.
 *
 * Quota protection (2026-12-25): when Firestore is unavailable / returns 429,
 * this route serves the bundled static snapshot (`public/data/alumni.json`)
 * so the directory never goes down during Spark daily quota exhaustion.
 * ========================================================================== */

const FIREBASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "leadgreen-fellowship";
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/(default)/documents`;

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
}

interface DirectoryRecord {
  name: string;
  cohort: string;
  photoURL: string;
  importedAt: string;
}

interface SnapshotRecord {
  name?: unknown;
  fullName?: unknown;
  cohort?: unknown;
  photoURL?: unknown;
  importedAt?: unknown;
}

function readStr(fields: Record<string, FirestoreValue>, key: string): string {
  const v = fields?.[key];
  if (!v) return "";
  if (typeof v.stringValue === "string") return v.stringValue.trim();
  if (typeof v.timestampValue === "string") return v.timestampValue.trim();
  return "";
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function buildSnapshotRecords(): DirectoryRecord[] {
  const raw = (alumniSnapshot as { records?: SnapshotRecord[] })?.records;
  if (!Array.isArray(raw)) return [];
  const out: DirectoryRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const name = cleanText(item.name) || cleanText(item.fullName);
    if (!name) continue;
    out.push({
      name,
      cohort: cleanText(item.cohort),
      photoURL: cleanText(item.photoURL),
      importedAt: cleanText(item.importedAt),
    });
  }
  return out;
}

function snapshotResponse(): NextResponse {
  const records = buildSnapshotRecords();
  if (!records.length) {
    return NextResponse.json(
      {
        ok: false,
        code: "SNAPSHOT_EMPTY",
        error: "Directory snapshot is not available.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(
    {
      ok: true,
      source: "snapshot",
      count: records.length,
      cachedAt:
        (alumniSnapshot as { generatedAt?: string })?.generatedAt ||
        new Date().toISOString(),
      records,
    },
    {
      status: 200,
      headers: {
        // Snapshot is a build-time artifact; short edge TTL lets a fresh deploy take over quickly.
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
        "CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      },
    }
  );
}

export async function GET() {
  const records: DirectoryRecord[] = [];

  let pageToken = "";
  let guard = 0;

  try {
    do {
      guard++;
      const params = new URLSearchParams();
      params.set("pageSize", "300");
      for (const fp of [
        "name",
        "fullName",
        "cohort",
        "photoURL",
        "importedAt",
        "isPublic",
      ]) {
        params.append("mask.fieldPaths", fp);
      }
      if (pageToken) {
        params.set("pageToken", pageToken);
      }

      const res = await fetch(
        `${FIRESTORE_REST_BASE}/alumni?${params.toString()}`,
        {
          signal: AbortSignal.timeout(12_000),
          next: { revalidate: 3600 },
        }
      );

      if (res.status === 429) {
        console.warn(
          "Firestore daily read quota reached; serving bundled alumni snapshot."
        );
        return snapshotResponse();
      }

      if (!res.ok) {
        console.warn(
          `Directory upstream returned HTTP ${res.status}; serving bundled alumni snapshot.`
        );
        return snapshotResponse();
      }

      const data = (await res.json()) as {
        documents?: Array<{ fields?: Record<string, FirestoreValue> }>;
        nextPageToken?: string;
      };

      for (const docItem of data.documents || []) {
        const fields = docItem.fields || {};
        if (fields.isPublic && fields.isPublic.booleanValue === false) {
          continue;
        }
        const name = (readStr(fields, "name") || readStr(fields, "fullName"))
          .replace(/\s+/g, " ")
          .trim();
        if (!name) continue;
        records.push({
          name,
          cohort: readStr(fields, "cohort"),
          photoURL: readStr(fields, "photoURL"),
          importedAt: readStr(fields, "importedAt"),
        });
      }

      pageToken = data.nextPageToken || "";
    } while (pageToken && guard < 25);

    if (!records.length) {
      return snapshotResponse();
    }

    return NextResponse.json(
      {
        ok: true,
        source: "firestore",
        count: records.length,
        cachedAt: new Date().toISOString(),
        records,
      },
      {
        status: 200,
        headers: {
          "Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
          "CDN-Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    console.warn(
      "Directory upstream fetch failed; serving bundled alumni snapshot:",
      err instanceof Error ? err.message : err
    );
    return snapshotResponse();
  }
}
