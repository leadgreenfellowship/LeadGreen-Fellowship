import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

export const runtime = "nodejs";

const FIREBASE_WEB_API_KEY =
  process.env.FIREBASE_WEB_API_KEY || "AIzaSyA5lPT8Fyp265fvebWq4BelNE0dYxuWvCE";
const PORTAL_BASE_URL =
  process.env.PORTAL_BASE_URL || "https://www.leadgreenfellowship.com";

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
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}

function escapeHtml(value: unknown): string {
  return String(value || "").replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[ch] ?? ch;
  });
}

function formatMessageHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map(
      (para) =>
        `<p style="margin: 0 0 12px 0;">${para.replace(/\n/g, "<br>")}</p>`
    )
    .join("");
}

async function verifyFirebaseAdminToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  const verifyRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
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
}

function buildApprovedEmail({
  fellowName,
  projectTitle,
  referenceId,
  message,
  portalUrl,
  replyTo,
}: {
  fellowName: string;
  projectTitle: string;
  referenceId: string;
  message: string;
  portalUrl: string;
  replyTo: string;
}) {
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
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#F7F9F8;font-family:'Plus Jakarta Sans','Helvetica Neue',Arial,sans-serif;color:#012722;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7F9F8;padding:36px 14px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DDE3E0;">
        <tr>
          <td style="background-color:#012722;padding:30px 36px;text-align:left;">
            <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#D5FF7B;margin-bottom:8px;">LeadGreen Fellowship Committee</div>
            <h1 style="color:#F7F9F8;margin:0;font-size:24px;font-weight:700;line-height:1.3;">Project Approved!</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:34px 36px 28px;line-height:1.65;font-size:15px;color:#012722;">
            <p style="font-size:16px;font-weight:700;margin:0 0 14px 0;">Congratulations, ${safeName}!</p>
            <p style="margin:0 0 18px 0;">We are pleased to inform you that your climate action project submission has been reviewed and <strong>officially approved</strong> by the LeadGreen Fellowship Committee.</p>
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7F9F8;border:1px solid #DDE3E0;border-radius:10px;margin-bottom:22px;">
              <tr><td style="padding:14px 18px;font-size:13px;color:#4E615E;">
                <div style="margin-bottom:${safeRef ? "6px" : "0"};"><strong style="color:#012722;">Project Title:</strong> ${safeTitle}</div>
                ${safeRef ? `<div><strong style="color:#012722;">Reference ID:</strong> ${safeRef}</div>` : ""}
              </td></tr>
            </table>
            ${personalNote ? `<div style="background-color:#F7F9F8;border:1px solid #DDE3E0;padding:18px 20px;border-radius:10px;margin:0 0 24px 0;"><div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#012722;margin-bottom:10px;">Note from the Review Team</div><div style="font-size:14px;line-height:1.65;color:#012722;">${noteHtml}</div></div>` : ""}
            <p style="margin:0 0 24px 0;">You have satisfied your fellowship project requirements. Thank you for your leadership and measurable impact in your community!</p>
            <div style="text-align:center;margin:28px 0 22px;">
              <a href="${safeUrl}" target="_blank" style="display:inline-block;background-color:#012722;color:#D5FF7B;text-decoration:none;padding:14px 30px;border-radius:9999px;font-weight:700;font-size:15px;">View Approved Project Status</a>
            </div>
            <p style="margin:0;color:#4E615E;">Warm regards,<br><strong style="color:#012722;">The LeadGreen Fellowship Review Team</strong></p>
          </td>
        </tr>
        <tr>
          <td style="background-color:#001714;padding:22px 36px;text-align:center;color:#A3B8B4;font-size:12px;line-height:1.6;">
            <p style="margin:0 0 6px 0;color:#F7F9F8;font-weight:600;">LeadGreen Fellowship Initiative</p>
            <p style="margin:0 0 8px 0;">Championing youth-led climate leadership across Africa.</p>
            <p style="margin:0;font-size:11px;">Questions? Reply to this email or contact <a href="mailto:${safeReplyTo}" style="color:#D5FF7B;text-decoration:none;">${safeReplyTo}</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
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
    personalNote ? "NOTE FROM THE REVIEW TEAM:" : "",
    personalNote || "",
    "",
    "You have satisfied your fellowship project requirements. View your approved status here:",
    portalUrl,
    "",
    "Warm regards,",
    "The LeadGreen Fellowship Review Team",
  ]
    .filter((line, idx, arr) => !(line === "" && (idx === 0 || arr[idx - 1] === "")))
    .join("\n");

  return { subject, html, text };
}

function buildRevisionEmail({
  fellowName,
  projectTitle,
  referenceId,
  message,
  portalUrl,
  replyTo,
}: {
  fellowName: string;
  projectTitle: string;
  referenceId: string;
  message: string;
  portalUrl: string;
  replyTo: string;
}) {
  const safeName = escapeHtml(fellowName || "Fellow");
  const safeTitle = escapeHtml(projectTitle || "Your Climate Action Project");
  const safeRef = escapeHtml(referenceId || "");
  const safeUrl = escapeHtml(portalUrl);
  const safeReplyTo = escapeHtml(replyTo);
  const feedbackHtml = formatMessageHtml(message);

  const subject = `Action Required: Revision Requested for Your LeadGreen Project${projectTitle ? ` — ${projectTitle}` : ""}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#F7F9F8;font-family:'Plus Jakarta Sans','Helvetica Neue',Arial,sans-serif;color:#012722;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7F9F8;padding:36px 14px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DDE3E0;">
        <tr>
          <td style="background-color:#012722;padding:30px 36px;text-align:left;">
            <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#D5FF7B;margin-bottom:8px;">LeadGreen Fellowship Committee</div>
            <h1 style="color:#F7F9F8;margin:0;font-size:24px;font-weight:700;line-height:1.3;">Project Revision Requested</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:34px 36px 28px;line-height:1.65;font-size:15px;color:#012722;">
            <p style="font-size:16px;font-weight:700;margin:0 0 14px 0;">Hello ${safeName},</p>
            <p style="margin:0 0 18px 0;">Thank you for submitting your climate action project to the LeadGreen Fellowship. Our review team has reviewed your submission and requires a few updates before we can approve it.</p>
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7F9F8;border:1px solid #DDE3E0;border-radius:10px;margin-bottom:22px;">
              <tr><td style="padding:14px 18px;font-size:13px;color:#4E615E;">
                <div style="margin-bottom:${safeRef ? "6px" : "0"};"><strong style="color:#012722;">Project Title:</strong> ${safeTitle}</div>
                ${safeRef ? `<div><strong style="color:#012722;">Reference ID:</strong> ${safeRef}</div>` : ""}
              </td></tr>
            </table>
            <div style="background-color:#FEF3C7;border:1px solid #F59E0B;padding:18px 20px;border-radius:10px;margin:0 0 24px 0;">
              <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#92400E;margin-bottom:10px;">What You Need to Update</div>
              <div style="font-size:14px;line-height:1.65;color:#78350F;">${feedbackHtml}</div>
            </div>
            <p style="margin:0 0 24px 0;">All of your previous answers and uploaded photos have been saved. Click the button below to open your submission, apply the requested changes, and click <strong>Submit Revised Project</strong>.</p>
            <div style="text-align:center;margin:28px 0 22px;">
              <a href="${safeUrl}" target="_blank" style="display:inline-block;background-color:#012722;color:#D5FF7B;text-decoration:none;padding:14px 30px;border-radius:9999px;font-weight:700;font-size:15px;">Revise &amp; Resubmit Project</a>
            </div>
            <p style="font-size:12px;color:#4E615E;margin:0 0 20px 0;word-break:break-all;">If the button doesn&rsquo;t open automatically, copy and paste this link into your browser:<br><a href="${safeUrl}" style="color:#012722;">${safeUrl}</a></p>
            <p style="margin:0;color:#4E615E;">Warm regards,<br><strong style="color:#012722;">The LeadGreen Fellowship Review Team</strong></p>
          </td>
        </tr>
        <tr>
          <td style="background-color:#001714;padding:22px 36px;text-align:center;color:#A3B8B4;font-size:12px;line-height:1.6;">
            <p style="margin:0 0 6px 0;color:#F7F9F8;font-weight:600;">LeadGreen Fellowship Initiative</p>
            <p style="margin:0 0 8px 0;">Championing youth-led climate leadership across Africa.</p>
            <p style="margin:0;font-size:11px;">Need help? Reply to this email or contact <a href="mailto:${safeReplyTo}" style="color:#D5FF7B;text-decoration:none;">${safeReplyTo}</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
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
    "The LeadGreen Fellowship Review Team",
  ]
    .filter((line, idx, arr) => !(line === "" && (idx === 0 || arr[idx - 1] === "")))
    .join("\n");

  return { subject, html, text };
}

function createGmailTransporter(gmailUser: string, gmailAppPassword: string) {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailAppPassword,
    },
  });
}

export async function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 200, headers: corsHeaders(req) });
}

export async function POST(req: Request) {
  const headers = corsHeaders(req);

  try {
    const authHeader = req.headers.get("authorization") || "";
    const idToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    if (!idToken) {
      return NextResponse.json(
        { ok: false, error: "Missing admin authorization token." },
        { status: 401, headers }
      );
    }

    const adminUser = await verifyFirebaseAdminToken(idToken);
    if (!adminUser) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid or expired admin session. Please log in again.",
        },
        { status: 401, headers }
      );
    }

    const gmailUser = (process.env.GMAIL_USER || "").trim();
    const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || "")
      .replace(/\s+/g, "")
      .trim();
    const fromName = (
      process.env.GMAIL_FROM_NAME || "LeadGreen Fellowship"
    ).trim();
    const replyTo = (
      process.env.GMAIL_REPLY_TO || "support@leadgreenfellowship.com"
    ).trim();

    if (!gmailUser || !gmailAppPassword) {
      return NextResponse.json(
        {
          ok: false,
          code: "GMAIL_NOT_CONFIGURED",
          error:
            "Gmail is not connected yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel Environment Variables and redeploy.",
        },
        { status: 503, headers }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const decision = String(body.decision || "revision_requested")
      .trim()
      .toLowerCase();

    if (decision === "test") {
      const target = adminUser.email || gmailUser;
      const transporter = createGmailTransporter(gmailUser, gmailAppPassword);
      const info = await transporter.sendMail({
        from: `"${fromName}" <${gmailUser}>`,
        to: target,
        replyTo,
        subject: "LeadGreen Admin — Gmail Connection Verified",
        text: `Your LeadGreen Admin panel is now connected to Gmail (${gmailUser}) and ready to send personalized project approval and revision emails to fellows.`,
        html: `<p><strong>Gmail Connected!</strong></p><p>Your LeadGreen Admin panel is connected to <code>${escapeHtml(gmailUser)}</code> and ready to send personalized project approval and revision emails to fellows.</p>`,
      });
      return NextResponse.json(
        {
          ok: true,
          decision: "test",
          messageId: info.messageId || "sent",
          sentTo: target,
          sentFrom: gmailUser,
        },
        { status: 200, headers }
      );
    }

    if (decision !== "approved" && decision !== "revision_requested") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Invalid decision type. Must be 'approved' or 'revision_requested'.",
        },
        { status: 400, headers }
      );
    }

    const fellowEmail = String(body.fellowEmail || "")
      .trim()
      .toLowerCase();
    const fellowName = String(body.fellowName || "Fellow")
      .trim()
      .slice(0, 120);
    const projectTitle = String(body.projectTitle || "")
      .trim()
      .slice(0, 200);
    const referenceId = String(body.referenceId || "")
      .trim()
      .slice(0, 80);
    const message = String(
      body.message !== undefined ? body.message : body.feedback || ""
    )
      .trim()
      .slice(0, 2000);
    const customSubject = String(body.subject || "")
      .trim()
      .slice(0, 200);

    if (!fellowEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fellowEmail)) {
      return NextResponse.json(
        { ok: false, error: "A valid fellow email address is required." },
        { status: 400, headers }
      );
    }

    if (decision === "revision_requested" && !message) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Personalized revision feedback is required when requesting a revision.",
        },
        { status: 400, headers }
      );
    }

    const params = new URLSearchParams();
    params.set("email", fellowEmail);
    if (fellowName && fellowName !== "Unknown Fellow") {
      params.set("name", fellowName);
    }
    const portalUrl = `${PORTAL_BASE_URL}/ProjectSubmission.html?${params.toString()}`;

    const emailContent =
      decision === "approved"
        ? buildApprovedEmail({
            fellowName,
            projectTitle,
            referenceId,
            message,
            portalUrl,
            replyTo,
          })
        : buildRevisionEmail({
            fellowName,
            projectTitle,
            referenceId,
            message,
            portalUrl,
            replyTo,
          });

    const transporter = createGmailTransporter(gmailUser, gmailAppPassword);
    const info = await transporter.sendMail({
      from: `"${fromName}" <${gmailUser}>`,
      to: fellowEmail,
      replyTo,
      subject: customSubject || emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    });

    return NextResponse.json(
      {
        ok: true,
        decision,
        messageId: info.messageId || "sent",
        sentTo: fellowEmail,
        sentFrom: gmailUser,
        sentBy: adminUser.email,
        portalUrl,
      },
      { status: 200, headers }
    );
  } catch (err: unknown) {
    const errorObj = err as { message?: string; code?: string };
    let friendlyError =
      errorObj?.message || "Unexpected error while sending email via Gmail.";
    if (
      errorObj &&
      (errorObj.code === "EAUTH" ||
        /535|Invalid login|BadCredentials/i.test(friendlyError))
    ) {
      friendlyError =
        "Gmail rejected the login. Make sure 2-Step Verification is enabled on your Google account and GMAIL_APP_PASSWORD is a valid 16-character App Password (not your normal Gmail password).";
    }
    return NextResponse.json(
      { ok: false, error: friendlyError },
      { status: 502, headers }
    );
  }
}
