import { NextResponse } from "next/server";

export const runtime = "nodejs";

/* ============================================================================
 * LeadGreen Fellowship — Edge-Cached Public Fellows Directory API
 * Dramatically cuts Firestore daily read usage (>99% reduction) by caching
 * the public `alumni` directory at the Vercel Edge CDN for 1 hour with
 * 24-hour stale-while-revalidate.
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

function readStr(fields: Record<string, FirestoreValue>, key: string): string {
  const v = fields?.[key];
  if (!v) return "";
  if (typeof v.stringValue === "string") return v.stringValue.trim();
  if (typeof v.timestampValue === "string") return v.timestampValue.trim();
  return "";
}

export async function GET() {
  const records: Array<{
    name: string;
    cohort: string;
    photoURL: string;
    importedAt: string;
  }> = [];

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
        return NextResponse.json(
          {
            ok: false,
            code: "QUOTA_EXCEEDED",
            error: "Firestore daily read quota reached.",
          },
          {
            status: 503,
            headers: { "Cache-Control": "no-store" },
          }
        );
      }

      if (!res.ok) {
        return NextResponse.json(
          {
            ok: false,
            code: "UPSTREAM_ERROR",
            error: `Directory upstream returned HTTP ${res.status}`,
          },
          {
            status: 502,
            headers: { "Cache-Control": "no-store" },
          }
        );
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

    return NextResponse.json(
      {
        ok: true,
        count: records.length,
        cachedAt: new Date().toISOString(),
        records,
      },
      {
        status: 200,
        headers: {
          "Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        code: "FETCH_FAILED",
        error:
          err instanceof Error
            ? err.message
            : "Unable to load fellows directory.",
      },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
