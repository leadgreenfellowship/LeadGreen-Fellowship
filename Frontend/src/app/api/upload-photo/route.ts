import { NextResponse } from "next/server";

export const runtime = "nodejs";

const CLOUDINARY_CLOUD_NAME = "evtfcuco";
const CLOUDINARY_UPLOAD_PRESET = "leadgreen_projects";
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
const MAX_DATA_URL_LENGTH = 4_100_000;
const CLOUDINARY_TIMEOUT_MS = 45_000;

const ALLOWED_ORIGINS = new Set([
  "https://www.leadgreenfellowship.com",
  "https://leadgreenfellowship.com",
  "https://leadgreen-fellowship.web.app",
  "https://leadgreen-fellowship.firebaseapp.com",
  "http://localhost:3000",
  "http://localhost:5000",
  "http://127.0.0.1:5500",
]);

function corsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get("origin") || "";
  const allowOrigin =
    ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app")
      ? origin
      : "https://www.leadgreenfellowship.com";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  };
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
  const check = (val: string) => allowedHosts.some((h) => val.includes(h));
  return Boolean((origin && check(origin)) || (referer && check(referer)));
}

function detectMimeFromBase64(b64: string): string | null {
  const sample = b64.slice(0, 32).replace(/\s+/g, "");
  let buf: Buffer;
  try {
    buf = Buffer.from(sample, "base64");
  } catch {
    return null;
  }
  if (!buf || buf.length < 4) return null;

  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    return "image/png";
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38)
    return "image/gif";
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (buf[0] === 0x42 && buf[1] === 0x4d) return "image/bmp";
  if (
    (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
    (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
  ) {
    return "image/tiff";
  }
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12).toLowerCase();
    if (brand.startsWith("avif") || brand.startsWith("avis")) return "image/avif";
    if (
      brand.startsWith("heic") ||
      brand.startsWith("heix") ||
      brand.startsWith("hevc") ||
      brand.startsWith("hevx") ||
      brand.startsWith("mif1") ||
      brand.startsWith("msf1")
    ) {
      return "image/heic";
    }
  }
  return null;
}

function normalizeImageDataUrl(raw: string): string | null {
  const match = /^data:([^;,]*);base64,([A-Za-z0-9+/=\s]+)$/i.exec(raw);
  if (!match) return null;

  const declaredMime = (match[1] || "").trim().toLowerCase();
  const b64Clean = match[2].replace(/\s+/g, "");
  if (!b64Clean || b64Clean.length < 16) return null;

  if (
    declaredMime.includes("svg") ||
    declaredMime.includes("html") ||
    declaredMime.includes("javascript")
  ) {
    return null;
  }

  const detectedMime = detectMimeFromBase64(b64Clean);
  if (detectedMime) {
    return `data:${detectedMime};base64,${b64Clean}`;
  }

  if (
    /^image\/(jpeg|jpg|png|webp|gif|heic|heif|avif|jfif|pjpeg|x-png|bmp|tiff)$/i.test(
      declaredMime
    )
  ) {
    const safeMime =
      declaredMime === "image/jpg" ||
      declaredMime === "image/jfif" ||
      declaredMime === "image/pjpeg"
        ? "image/jpeg"
        : declaredMime === "image/x-png"
          ? "image/png"
          : declaredMime;
    return `data:${safeMime};base64,${b64Clean}`;
  }

  return null;
}

async function uploadToCloudinary(
  dataUrl: string,
  safeMissionId: string
): Promise<
  | { ok: true; secure_url: string }
  | { ok: false; status: number; error: string }
> {
  const params = new URLSearchParams();
  params.append("file", dataUrl);
  params.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  params.append("folder", `leadgreen/projects/${safeMissionId}`);

  let lastErr: { status: number; message: string } | null = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLOUDINARY_TIMEOUT_MS);
    try {
      const cloudRes = await fetch(CLOUDINARY_UPLOAD_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const cloudData = (await cloudRes.json().catch(() => ({}))) as {
        secure_url?: string;
        error?: { message?: string };
      };
      if (cloudRes.ok && cloudData.secure_url) {
        return { ok: true, secure_url: cloudData.secure_url };
      }

      const msg =
        (cloudData.error && cloudData.error.message) ||
        `Cloudinary relay failed (HTTP ${cloudRes.status})`;
      lastErr = { status: cloudRes.status, message: msg };

      if (cloudRes.status < 500 && cloudRes.status !== 429) {
        return {
          ok: false,
          status: cloudRes.status >= 400 && cloudRes.status < 500 ? 400 : 502,
          error: msg,
        };
      }
    } catch (err: unknown) {
      clearTimeout(timer);
      const errObj = err as { name?: string; message?: string };
      const isAbort = errObj && errObj.name === "AbortError";
      lastErr = {
        status: 504,
        message: isAbort
          ? "Upstream photo storage timed out."
          : errObj?.message || "Upstream photo network error.",
      };
    }
  }

  return {
    ok: false,
    status: lastErr && lastErr.status === 504 ? 504 : 502,
    error: (lastErr && lastErr.message) || "Cloudinary relay failed.",
  };
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 200, headers: corsHeaders(req) });
}

export async function POST(req: Request) {
  const headers = corsHeaders(req);

  if (!isAllowedCaller(req)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin" },
      { status: 403, headers }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const rawImageDataUrl = String(body.imageDataUrl || body.file || "").trim();
    const rawMissionId = String(body.missionId || "submission").trim();
    const safeMissionId =
      rawMissionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "submission";

    if (!rawImageDataUrl) {
      return NextResponse.json(
        { ok: false, error: "Missing image data." },
        { status: 400, headers }
      );
    }

    if (rawImageDataUrl.length > MAX_DATA_URL_LENGTH) {
      return NextResponse.json(
        {
          ok: false,
          error: "Image is too large for backup relay (max 3 MB).",
        },
        { status: 413, headers }
      );
    }

    const normalizedDataUrl = normalizeImageDataUrl(rawImageDataUrl);
    if (!normalizedDataUrl) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Only valid raster image uploads (JPG, PNG, WebP, HEIC, GIF) are accepted.",
        },
        { status: 400, headers }
      );
    }

    const result = await uploadToCloudinary(normalizedDataUrl, safeMissionId);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status || 502, headers }
      );
    }

    return NextResponse.json(
      { ok: true, secure_url: result.secure_url },
      { status: 200, headers }
    );
  } catch (err: unknown) {
    const errObj = err as { message?: string };
    return NextResponse.json(
      {
        ok: false,
        error: errObj?.message || "Unexpected error during photo relay.",
      },
      { status: 500, headers }
    );
  }
}
