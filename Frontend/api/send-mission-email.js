// Vercel Serverless Function: Send Personalized Project Decision Emails via Gmail SMTP
// Endpoint: POST /api/send-mission-email
// Supports:
//   - decision: "approved"           -> Personalized Approval / Congratulations email
//   - decision: "revision_requested" -> Personalized Revision / Disapproval email with direct resubmit link
//   - decision: "test"               -> Sends a Gmail test email to the signed-in admin
//
// Security:
//   - Verifies the caller's Firebase Auth ID token (LeadGreen Admin session)
//
// Required Vercel Environment Variables:
//   - GMAIL_USER          (e.g. leadgreenfellowship@gmail.com or Google Workspace email)
//   - GMAIL_APP_PASSWORD  (16-character Google App Password — spaces are stripped automatically)
// Optional Vercel Environment Variables:
//   - GMAIL_FROM_NAME     (defaults to "LeadGreen Fellowship")
//   - GMAIL_REPLY_TO      (defaults to support@leadgreenfellowship.com)

const nodemailer = require("nodemailer");

const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || "AIzaSyA5lPT8Fyp265fvebWq4BelNE0dYxuWvCE";
const PORTAL_BASE_URL = process.env.PORTAL_BASE_URL || "https://www.leadgreenfellowship.com";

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
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[ch]));
}

function formatMessageHtml(text) {
    return escapeHtml(text)
        .replace(/\r\n/g, "\n")
        .split(/\n{2,}/)
        .map((para) => `<p style="margin: 0 0 12px 0;">${para.replace(/\n/g, "<br>")}</p>`)
        .join("");
}

async function verifyFirebaseAdminToken(idToken) {
    const verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken })
        }
    );

    const data = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !Array.isArray(data.users) || data.users.length === 0) {
        return null;
    }

    const user = data.users[0];
    if (user.disabled) {
        return null;
    }

    return {
        uid: user.localId,
        email: user.email || ""
    };
}

function buildApprovedEmail({ fellowName, projectTitle, referenceId, message, portalUrl, replyTo }) {
    const safeName = escapeHtml(fellowName || "Fellow");
    const safeTitle = escapeHtml(projectTitle || "Your Climate Action Project");
    const safeRef = escapeHtml(referenceId || "");
    const safeUrl = escapeHtml(portalUrl);
    const safeReplyTo = escapeHtml(replyTo);
    const personalNote = (message || "").trim();
    const noteHtml = personalNote ? formatMessageHtml(personalNote) : "";

    const subject = `Congratulations! Your LeadGreen Project Has Been Approved${projectTitle ? ` — ${projectTitle}` : ""}`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F7F4; font-family: 'Helvetica Neue', Arial, sans-serif; color: #1F2937;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F4F7F4; padding: 36px 14px;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; width: 100%; background: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
                    <!-- Header -->
                    <tr>
                        <td style="background-color: #085931; padding: 30px 36px; text-align: left;">
                            <div style="font-size: 11px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #6EE7B7; margin-bottom: 8px;">LeadGreen Fellowship Committee</div>
                            <h1 style="color: #FFFFFF; margin: 0; font-size: 24px; font-weight: 800; line-height: 1.3;">Project Approved!</h1>
                        </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                        <td style="padding: 34px 36px 28px; line-height: 1.65; font-size: 15px; color: #374151;">
                            <p style="font-size: 16px; font-weight: 700; color: #111827; margin: 0 0 14px 0;">
                                Congratulations, ${safeName}!
                            </p>
                            <p style="margin: 0 0 18px 0;">
                                We are pleased to inform you that your climate action project submission has been reviewed and <strong>officially approved</strong> by the LeadGreen Fellowship Committee.
                            </p>

                            <!-- Project Summary -->
                            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; margin-bottom: 22px;">
                                <tr>
                                    <td style="padding: 14px 18px; font-size: 13px; color: #4B5563;">
                                        <div style="margin-bottom: ${safeRef ? "6px" : "0"};"><strong style="color: #111827;">Project Title:</strong> ${safeTitle}</div>
                                        ${safeRef ? `<div><strong style="color: #111827;">Reference ID:</strong> ${safeRef}</div>` : ""}
                                    </td>
                                </tr>
                            </table>

                            ${personalNote ? `
                            <!-- Reviewer Note Box -->
                            <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-left: 4px solid #0E8549; padding: 18px 20px; border-radius: 8px; margin: 0 0 24px 0;">
                                <div style="font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #065F46; margin-bottom: 10px;">
                                    Note from the Review Team
                                </div>
                                <div style="font-size: 14px; line-height: 1.65; color: #064E3B;">
                                    ${noteHtml}
                                </div>
                            </div>` : ""}

                            <p style="margin: 0 0 24px 0;">
                                You have satisfied your fellowship project requirements. Thank you for your leadership and measurable impact in your community!
                            </p>

                            <!-- CTA Button -->
                            <div style="text-align: center; margin: 28px 0 22px;">
                                <a href="${safeUrl}" target="_blank" style="display: inline-block; background-color: #0E8549; color: #FFFFFF; text-decoration: none; padding: 14px 30px; border-radius: 8px; font-weight: 700; font-size: 15px; letter-spacing: 0.3px;">
                                    View Approved Project Status
                                </a>
                            </div>

                            <p style="margin: 0; color: #4B5563;">
                                Warm regards,<br>
                                <strong>The LeadGreen Fellowship Review Team</strong>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #0C1824; padding: 22px 36px; text-align: center; color: #9CA3AF; font-size: 12px; line-height: 1.6;">
                            <p style="margin: 0 0 6px 0; color: #D1D5DB; font-weight: 600;">LeadGreen Fellowship Initiative</p>
                            <p style="margin: 0 0 8px 0;">Championing youth-led climate leadership across Africa.</p>
                            <p style="margin: 0; font-size: 11px;">
                                Questions? Reply to this email or contact <a href="mailto:${safeReplyTo}" style="color: #6EE7B7; text-decoration: none;">${safeReplyTo}</a>
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;

    const text = [
        `Congratulations, ${fellowName || "Fellow"}!`,
        "",
        "We are pleased to inform you that your climate action project submission has been reviewed and officially approved by the LeadGreen Fellowship Committee.",
        "",
        `Project Title: ${projectTitle || "Your Climate Action Project"}`,
        referenceId ? `Reference ID: ${referenceId}` : "",
        personalNote ? "" : "",
        personalNote ? "NOTE FROM THE REVIEW TEAM:" : "",
        personalNote || "",
        "",
        "You have satisfied your fellowship project requirements. View your approved status here:",
        portalUrl,
        "",
        "Warm regards,",
        "The LeadGreen Fellowship Review Team"
    ].filter((line, idx, arr) => !(line === "" && (idx === 0 || arr[idx - 1] === ""))).join("\n");

    return { subject, html, text };
}

function buildRevisionEmail({ fellowName, projectTitle, referenceId, message, portalUrl, replyTo }) {
    const safeName = escapeHtml(fellowName || "Fellow");
    const safeTitle = escapeHtml(projectTitle || "Your Climate Action Project");
    const safeRef = escapeHtml(referenceId || "");
    const safeUrl = escapeHtml(portalUrl);
    const safeReplyTo = escapeHtml(replyTo);
    const feedbackHtml = formatMessageHtml(message);

    const subject = `Action Required: Revision Requested for Your LeadGreen Project${projectTitle ? ` — ${projectTitle}` : ""}`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F7F4; font-family: 'Helvetica Neue', Arial, sans-serif; color: #1F2937;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F4F7F4; padding: 36px 14px;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; width: 100%; background: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
                    <!-- Header -->
                    <tr>
                        <td style="background-color: #085931; padding: 30px 36px; text-align: left;">
                            <div style="font-size: 11px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #6EE7B7; margin-bottom: 8px;">LeadGreen Fellowship Committee</div>
                            <h1 style="color: #FFFFFF; margin: 0; font-size: 24px; font-weight: 800; line-height: 1.3;">Project Revision Requested</h1>
                        </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                        <td style="padding: 34px 36px 28px; line-height: 1.65; font-size: 15px; color: #374151;">
                            <p style="font-size: 16px; font-weight: 700; color: #111827; margin: 0 0 14px 0;">
                                Hello ${safeName},
                            </p>
                            <p style="margin: 0 0 18px 0;">
                                Thank you for submitting your climate action project to the LeadGreen Fellowship. Our review team has reviewed your submission and requires a few updates before we can approve it.
                            </p>

                            <!-- Project Summary -->
                            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; margin-bottom: 22px;">
                                <tr>
                                    <td style="padding: 14px 18px; font-size: 13px; color: #4B5563;">
                                        <div style="margin-bottom: ${safeRef ? "6px" : "0"};"><strong style="color: #111827;">Project Title:</strong> ${safeTitle}</div>
                                        ${safeRef ? `<div><strong style="color: #111827;">Reference ID:</strong> ${safeRef}</div>` : ""}
                                    </td>
                                </tr>
                            </table>

                            <!-- Reviewer Feedback Box -->
                            <div style="background-color: #EFF6FF; border: 1px solid #BFDBFE; border-left: 4px solid #2563EB; padding: 18px 20px; border-radius: 8px; margin: 0 0 24px 0;">
                                <div style="font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #1E40AF; margin-bottom: 10px;">
                                    What You Need to Update
                                </div>
                                <div style="font-size: 14px; line-height: 1.65; color: #1E3A8A;">
                                    ${feedbackHtml}
                                </div>
                            </div>

                            <p style="margin: 0 0 24px 0;">
                                All of your previous answers and uploaded photos have been saved. Click the button below to open your submission, apply the requested changes, and click <strong>Submit Revised Project</strong>.
                            </p>

                            <!-- CTA Button -->
                            <div style="text-align: center; margin: 28px 0 22px;">
                                <a href="${safeUrl}" target="_blank" style="display: inline-block; background-color: #0E8549; color: #FFFFFF; text-decoration: none; padding: 14px 30px; border-radius: 8px; font-weight: 700; font-size: 15px; letter-spacing: 0.3px;">
                                    Revise &amp; Resubmit Project
                                </a>
                            </div>

                            <p style="font-size: 12px; color: #6B7280; margin: 0 0 20px 0; word-break: break-all;">
                                If the button doesn&rsquo;t open automatically, copy and paste this link into your browser:<br>
                                <a href="${safeUrl}" style="color: #0E8549;">${safeUrl}</a>
                            </p>

                            <p style="margin: 0; color: #4B5563;">
                                Warm regards,<br>
                                <strong>The LeadGreen Fellowship Review Team</strong>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #0C1824; padding: 22px 36px; text-align: center; color: #9CA3AF; font-size: 12px; line-height: 1.6;">
                            <p style="margin: 0 0 6px 0; color: #D1D5DB; font-weight: 600;">LeadGreen Fellowship Initiative</p>
                            <p style="margin: 0 0 8px 0;">Championing youth-led climate leadership across Africa.</p>
                            <p style="margin: 0; font-size: 11px;">
                                Need help? Reply to this email or contact <a href="mailto:${safeReplyTo}" style="color: #6EE7B7; text-decoration: none;">${safeReplyTo}</a>
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;

    const text = [
        `Hello ${fellowName || "Fellow"},`,
        "",
        "Thank you for submitting your climate action project to the LeadGreen Fellowship. Our review team has reviewed your submission and requires a few updates before approval.",
        "",
        `Project Title: ${projectTitle || "Your Climate Action Project"}`,
        referenceId ? `Reference ID: ${referenceId}` : "",
        "",
        "WHAT YOU NEED TO UPDATE:",
        message,
        "",
        "All of your previous answers and uploaded photos have been saved. Use the link below to open your pre-filled form, make the requested updates, and click Submit Revised Project:",
        portalUrl,
        "",
        `Need help? Reply to this email or contact ${replyTo}.`,
        "",
        "Warm regards,",
        "The LeadGreen Fellowship Review Team"
    ].filter((line, idx, arr) => !(line === "" && (idx === 0 || arr[idx - 1] === ""))).join("\n");

    return { subject, html, text };
}

function createGmailTransporter(gmailUser, gmailAppPassword) {
    return nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
            user: gmailUser,
            pass: gmailAppPassword
        }
    });
}

module.exports = async function handler(req, res) {
    setCorsHeaders(req, res);

    if (req.method === "OPTIONS") {
        return res.status(200).end();
    }

    if (req.method !== "POST") {
        return res.status(405).json({ ok: false, error: "Method Not Allowed" });
    }

    try {
        // 1. Authenticate caller via Firebase Admin Auth ID token
        const authHeader = req.headers.authorization || "";
        const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
        if (!idToken) {
            return res.status(401).json({ ok: false, error: "Missing admin authorization token." });
        }

        const adminUser = await verifyFirebaseAdminToken(idToken);
        if (!adminUser) {
            return res.status(401).json({ ok: false, error: "Invalid or expired admin session. Please log in again." });
        }

        // 2. Verify Gmail SMTP configuration in Vercel Environment Variables
        const gmailUser = (process.env.GMAIL_USER || "").trim();
        const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "").trim();
        const fromName = (process.env.GMAIL_FROM_NAME || "LeadGreen Fellowship").trim();
        const replyTo = (process.env.GMAIL_REPLY_TO || "support@leadgreenfellowship.com").trim();

        if (!gmailUser || !gmailAppPassword) {
            return res.status(503).json({
                ok: false,
                code: "GMAIL_NOT_CONFIGURED",
                error: "Gmail is not connected yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel Environment Variables and redeploy."
            });
        }

        // 3. Parse & validate payload
        const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
        const decision = String(body.decision || "revision_requested").trim().toLowerCase();

        // Optional admin self-test
        if (decision === "test") {
            const target = adminUser.email || gmailUser;
            const transporter = createGmailTransporter(gmailUser, gmailAppPassword);
            const info = await transporter.sendMail({
                from: `"${fromName}" <${gmailUser}>`,
                to: target,
                replyTo,
                subject: "LeadGreen Admin — Gmail Connection Verified",
                text: `Your LeadGreen Admin panel is now connected to Gmail (${gmailUser}) and ready to send personalized project approval and revision emails to fellows.`,
                html: `<p><strong>Gmail Connected!</strong></p><p>Your LeadGreen Admin panel is connected to <code>${escapeHtml(gmailUser)}</code> and ready to send personalized project approval and revision emails to fellows.</p>`
            });
            return res.status(200).json({
                ok: true,
                decision: "test",
                messageId: info.messageId || "sent",
                sentTo: target,
                sentFrom: gmailUser
            });
        }

        if (decision !== "approved" && decision !== "revision_requested") {
            return res.status(400).json({ ok: false, error: "Invalid decision type. Must be 'approved' or 'revision_requested'." });
        }

        const fellowEmail = String(body.fellowEmail || "").trim().toLowerCase();
        const fellowName = String(body.fellowName || "Fellow").trim().slice(0, 120);
        const projectTitle = String(body.projectTitle || "").trim().slice(0, 200);
        const referenceId = String(body.referenceId || "").trim().slice(0, 80);
        const message = String(body.message !== undefined ? body.message : (body.feedback || "")).trim().slice(0, 2000);
        const customSubject = String(body.subject || "").trim().slice(0, 200);

        if (!fellowEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fellowEmail)) {
            return res.status(400).json({ ok: false, error: "A valid fellow email address is required." });
        }

        if (decision === "revision_requested" && !message) {
            return res.status(400).json({ ok: false, error: "Personalized revision feedback is required when requesting a revision." });
        }

        // 4. Construct direct pre-filled portal URL
        const params = new URLSearchParams();
        params.set("email", fellowEmail);
        if (fellowName && fellowName !== "Unknown Fellow") {
            params.set("name", fellowName);
        }
        const portalUrl = `${PORTAL_BASE_URL}/ProjectSubmission.html?${params.toString()}`;

        const emailContent = decision === "approved"
            ? buildApprovedEmail({ fellowName, projectTitle, referenceId, message, portalUrl, replyTo })
            : buildRevisionEmail({ fellowName, projectTitle, referenceId, message, portalUrl, replyTo });

        // 5. Send via Gmail SMTP (nodemailer)
        const transporter = createGmailTransporter(gmailUser, gmailAppPassword);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${gmailUser}>`,
            to: fellowEmail,
            replyTo,
            subject: customSubject || emailContent.subject,
            html: emailContent.html,
            text: emailContent.text
        });

        return res.status(200).json({
            ok: true,
            decision,
            messageId: info.messageId || "sent",
            sentTo: fellowEmail,
            sentFrom: gmailUser,
            sentBy: adminUser.email,
            portalUrl
        });
    } catch (err) {
        console.error("send-mission-email Gmail error:", err);
        let friendlyError = err.message || "Unexpected error while sending email via Gmail.";
        if (err && (err.code === "EAUTH" || /535|Invalid login|BadCredentials/i.test(friendlyError))) {
            friendlyError = "Gmail rejected the login. Make sure 2-Step Verification is enabled on your Google account and GMAIL_APP_PASSWORD is a valid 16-character App Password (not your normal Gmail password).";
        }
        return res.status(502).json({
            ok: false,
            error: friendlyError
        });
    }
};
