// Vercel Serverless Function: Same-Origin Backup Photo Upload Relay to Cloudinary
// Endpoint: POST /api/upload-photo
// Purpose: Automatic fallback when a fellow's mobile carrier, DNS, or Android WebView
// blocks or drops direct cross-origin XHR uploads to api.cloudinary.com.

const CLOUDINARY_CLOUD_NAME = "evtfcuco";
const CLOUDINARY_UPLOAD_PRESET = "leadgreen_projects";
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
const MAX_DATA_URL_LENGTH = 5_500_000; // ~4 MB binary max (safely under Vercel 4.5 MB body limit)
const VALID_IMAGE_DATA_URL = /^data:image\/(jpeg|jpg|png|webp|gif|heic|heif|avif);base64,[A-Za-z0-9+/=\s]+$/i;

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
}

function isAllowedCaller(req) {
    const origin = (req.headers.origin || "").toLowerCase();
    const referer = (req.headers.referer || "").toLowerCase();
    if (!origin && !referer) return true; // allow direct server/diagnostic curl or privacy-stripped mobile browsers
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
        const imageDataUrl = String(body.imageDataUrl || "").trim();
        const rawMissionId = String(body.missionId || "submission").trim();
        const safeMissionId = rawMissionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "submission";

        if (!imageDataUrl) {
            return res.status(400).json({ ok: false, error: "Missing image data." });
        }

        if (imageDataUrl.length > MAX_DATA_URL_LENGTH) {
            return res.status(413).json({ ok: false, error: "Image is too large for backup relay (max 4 MB)." });
        }

        if (!VALID_IMAGE_DATA_URL.test(imageDataUrl)) {
            return res.status(400).json({ ok: false, error: "Only valid base64 image uploads are accepted." });
        }

        const params = new URLSearchParams();
        params.append("file", imageDataUrl);
        params.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
        params.append("folder", `leadgreen/projects/${safeMissionId}`);

        const cloudRes = await fetch(CLOUDINARY_UPLOAD_URL, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: params.toString()
        });

        const cloudData = await cloudRes.json().catch(() => ({}));

        if (!cloudRes.ok || !cloudData.secure_url) {
            const msg =
                (cloudData.error && cloudData.error.message) ||
                `Cloudinary relay failed (HTTP ${cloudRes.status})`;
            return res.status(502).json({ ok: false, error: msg });
        }

        return res.status(200).json({
            ok: true,
            secure_url: cloudData.secure_url
        });
    } catch (err) {
        console.error("upload-photo relay error:", err);
        return res.status(500).json({
            ok: false,
            error: err.message || "Backup photo relay encountered an error."
        });
    }
};
