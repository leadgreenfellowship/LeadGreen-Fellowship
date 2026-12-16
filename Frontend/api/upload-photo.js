// Vercel Serverless Function: Same-Origin Backup Photo Upload Relay to Cloudinary
// Endpoint: POST /api/upload-photo
// Purpose: Reliable fallback when a fellow's mobile carrier, DNS, or Android WebView
// blocks or drops direct cross-origin uploads to api.cloudinary.com.

const CLOUDINARY_CLOUD_NAME = "evtfcuco";
const CLOUDINARY_UPLOAD_PRESET = "leadgreen_projects";
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
const MAX_DATA_URL_LENGTH = 4100000; // ~3.0 MB binary max (safely under Vercel 4.5 MB request body limit)
const CLOUDINARY_TIMEOUT_MS = 45000;

const ALLOWED_ORIGINS = new Set([
    "https://www.leadgreenfellowship.com",
    "https://leadgreenfellowship.com",
    "https://leadgreen-fellowship.web.app",
    "https://leadgreen-fellowship.firebaseapp.com",
    "http://localhost:3000",
    "http://localhost:5000",
    "http://127.0.0.1:5500"
]);

function setCorsHeaders(req, res) {
    const origin = req.headers.origin || "";
    if (ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app")) {
        res.setHeader("Access-Control-Allow-Origin", origin);
    } else {
        res.setHeader("Access-Control-Allow-Origin", "https://www.leadgreenfellowship.com");
    }
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Max-Age", "86400");
}

function isAllowedCaller(req) {
    const origin = (req.headers.origin || "").toLowerCase();
    const referer = (req.headers.referer || "").toLowerCase();
    if (!origin && !referer) return true;
    const allowedHosts = [
        "leadgreenfellowship.com",
        "leadgreen-fellowship.web.app",
        "leadgreen-fellowship.firebaseapp.com",
        ".vercel.app",
        "localhost",
        "127.0.0.1"
    ];
    const check = (val) => allowedHosts.some((h) => val.includes(h));
    return (origin && check(origin)) || (referer && check(referer));
}

function detectMimeFromBase64(b64) {
    // Inspect first 16 decoded bytes for real raster image signatures (blocks SVG/HTML/PDF/scripts)
    const sample = b64.slice(0, 32).replace(/\s+/g, "");
    let buf;
    try {
        buf = Buffer.from(sample, "base64");
    } catch (_) {
        return null;
    }
    if (!buf || buf.length < 4) return null;

    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
    // GIF: 47 49 46 38
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return "image/gif";
    // WebP: RIFF....WEBP
    if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
    // BMP: 42 4D
    if (buf[0] === 0x42 && buf[1] === 0x4d) return "image/bmp";
    // TIFF: II* or MM*
    if ((buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
        (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)) return "image/tiff";
    // HEIC / HEIF / AVIF ISO Base Media box: ....ftyp
    if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
        const brand = buf.toString("ascii", 8, 12).toLowerCase();
        if (brand.startsWith("avif") || brand.startsWith("avis")) return "image/avif";
        if (brand.startsWith("heic") || brand.startsWith("heix") || brand.startsWith("hevc") || brand.startsWith("hevx") || brand.startsWith("mif1") || brand.startsWith("msf1")) {
            return "image/heic";
        }
    }
    return null;
}

function normalizeImageDataUrl(raw) {
    const match = /^data:([^;,]*);base64,([A-Za-z0-9+/=\s]+)$/i.exec(raw);
    if (!match) return null;

    const declaredMime = (match[1] || "").trim().toLowerCase();
    const b64Clean = match[2].replace(/\s+/g, "");
    if (!b64Clean || b64Clean.length < 16) return null;

    // Never allow SVG or active script payloads through the photo relay
    if (declaredMime.includes("svg") || declaredMime.includes("html") || declaredMime.includes("javascript")) {
        return null;
    }

    const detectedMime = detectMimeFromBase64(b64Clean);
    if (detectedMime) {
        return `data:${detectedMime};base64,${b64Clean}`;
    }

    // Fallback: trust recognized raster image MIME types even if exotic container header
    if (/^image\/(jpeg|jpg|png|webp|gif|heic|heif|avif|jfif|pjpeg|x-png|bmp|tiff)$/i.test(declaredMime)) {
        const safeMime = (declaredMime === "image/jpg" || declaredMime === "image/jfif" || declaredMime === "image/pjpeg")
            ? "image/jpeg"
            : (declaredMime === "image/x-png" ? "image/png" : declaredMime);
        return `data:${safeMime};base64,${b64Clean}`;
    }

    return null;
}

async function uploadToCloudinary(dataUrl, safeMissionId) {
    const params = new URLSearchParams();
    params.append("file", dataUrl);
    params.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    params.append("folder", `leadgreen/projects/${safeMissionId}`);

    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), CLOUDINARY_TIMEOUT_MS);
        try {
            const cloudRes = await fetch(CLOUDINARY_UPLOAD_URL, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: params.toString(),
                signal: controller.signal
            });
            clearTimeout(timer);

            const cloudData = await cloudRes.json().catch(() => ({}));
            if (cloudRes.ok && cloudData.secure_url) {
                return { ok: true, secure_url: cloudData.secure_url };
            }

            const msg =
                (cloudData.error && cloudData.error.message) ||
                `Cloudinary relay failed (HTTP ${cloudRes.status})`;
            lastErr = { status: cloudRes.status, message: msg };

            // Only retry transient 5xx / 429 upstream errors
            if (cloudRes.status < 500 && cloudRes.status !== 429) {
                return { ok: false, status: cloudRes.status >= 400 && cloudRes.status < 500 ? 400 : 502, error: msg };
            }
        } catch (err) {
            clearTimeout(timer);
            const isAbort = err && err.name === "AbortError";
            lastErr = { status: 504, message: isAbort ? "Upstream photo storage timed out." : (err.message || "Upstream photo network error.") };
        }
    }

    return {
        ok: false,
        status: (lastErr && lastErr.status === 504) ? 504 : 502,
        error: (lastErr && lastErr.message) || "Cloudinary relay failed."
    };
}

module.exports = async function handler(req, res) {
    setCorsHeaders(req, res);

    if (req.method === "OPTIONS") {
        return res.status(200).end();
    }

    if (req.method !== "POST") {
        return res.status(405).json({ ok: false, error: "Method Not Allowed" });
    }

    if (!isAllowedCaller(req)) {
        return res.status(403).json({ ok: false, error: "Forbidden origin" });
    }

    try {
        const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
        const rawImageDataUrl = String(body.imageDataUrl || body.file || "").trim();
        const rawMissionId = String(body.missionId || "submission").trim();
        const safeMissionId = rawMissionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "submission";

        if (!rawImageDataUrl) {
            return res.status(400).json({ ok: false, error: "Missing image data." });
        }

        if (rawImageDataUrl.length > MAX_DATA_URL_LENGTH) {
            return res.status(413).json({ ok: false, error: "Image is too large for backup relay (max 3 MB)." });
        }

        const normalizedDataUrl = normalizeImageDataUrl(rawImageDataUrl);
        if (!normalizedDataUrl) {
            return res.status(400).json({ ok: false, error: "Only valid raster image uploads (JPG, PNG, WebP, HEIC, GIF) are accepted." });
        }

        const result = await uploadToCloudinary(normalizedDataUrl, safeMissionId);
        if (!result.ok) {
            return res.status(result.status || 502).json({ ok: false, error: result.error });
        }

        return res.status(200).json({
            ok: true,
            secure_url: result.secure_url
        });
    } catch (err) {
        console.error("upload-photo relay error:", err);
        return res.status(500).json({
            ok: false,
            error: err.message || "Backup photo relay encountered an error."
        });
    }
};
