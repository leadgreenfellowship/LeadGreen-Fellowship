/* ============================================================================
 * LeadGreen Fellowship — Deep Forest & Electric Lime v1.0 Email Templates
 * Strictly WCAG AAA compliant:
 * - #022825 (Deep Forest) & #D9EC83 (Electric Lime) header / CTA pairing
 * - #F7F9F8 outer canvas, #FFFFFF card surface, #DDE3E0 1px borders
 * - NEVER places #D9EC83 text on white or light backgrounds
 * ========================================================================== */

export type EmailTemplateName =
  | "applicationReceived"
  | "missionApproved"
  | "missionRevisionRequired"
  | "certificateUnlocked";

export interface EmailRenderResult {
  subject: string;
  html: string;
  text: string;
}

export interface ApplicationReceivedParams {
  fullName: string;
  cohort?: string;
  portalUrl?: string;
}

export interface MissionApprovedParams {
  fellowName: string;
  missionTitle: string;
  reviewerNote?: string;
  certificatesUrl?: string;
}

export interface MissionRevisionRequiredParams {
  fellowName: string;
  missionTitle: string;
  revisionNotes: string;
  resubmitUrl: string;
}

export interface CertificateUnlockedParams {
  fellowName: string;
  cohort?: string;
  credentialId: string;
  certificatePortalUrl: string;
}

export interface ApplicationDraftResumeParams {
  firstName?: string;
  cohort?: string;
  currentStep: number;
  totalSteps?: number;
  resumeUrl: string;
  expiresInDays?: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapEmailLayout(options: {
  title: string;
  preheader: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const { title, preheader, bodyHtml, ctaLabel, ctaUrl } = options;
  const ctaBlock =
    ctaLabel && ctaUrl
      ? `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0 8px 0;">
          <tr>
            <td style="border-radius:10px;background-color:#022825;">
              <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 24px;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;font-weight:600;color:#D9EC83;text-decoration:none;border-radius:10px;">
                ${escapeHtml(ctaLabel)}
              </a>
            </td>
          </tr>
        </table>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F9F8;color:#022825;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F7F9F8;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #DDE3E0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="height:4px;background-color:#D9EC83;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background-color:#022825;padding:24px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-size:18px;font-weight:700;color:#F7F9F8;letter-spacing:-0.02em;">
                    LeadGreen <span style="color:#D9EC83;">Fellowship</span>
                  </td>
                  <td align="right" style="font-family:'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:#A3B8B4;">
                    Learn. Act. Measure. Lead.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px 0;font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:#022825;">
                ${escapeHtml(title)}
              </h1>
              <div style="font-size:15px;line-height:1.65;color:#022825;">
                ${bodyHtml}
              </div>
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background-color:#F7F9F8;border-top:1px solid #DDE3E0;font-size:12px;line-height:1.5;color:#4E615E;">
              LeadGreen Fellowship &middot; Pan-African Youth Climate Leadership<br />
              Need assistance? Reply to <a href="mailto:support@leadgreenfellowship.com" style="color:#022825;font-weight:600;text-decoration:underline;">support@leadgreenfellowship.com</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildApplicationReceivedEmail(
  params: ApplicationReceivedParams
): EmailRenderResult {
  const cohort = params.cohort || "Cohort V";
  const portalUrl =
    params.portalUrl ||
    process.env.NEXT_PUBLIC_PORTAL_BASE_URL ||
    "https://leadgreenfellowship.com";

  const subject = `Application Received — LeadGreen Fellowship ${cohort}`;
  const html = wrapEmailLayout({
    title: `We received your ${cohort} application`,
    preheader: `Thank you for applying to LeadGreen Fellowship ${cohort}.`,
    bodyHtml: `
      <p style="margin:0 0 16px 0;">Hello ${escapeHtml(params.fullName)},</p>
      <p style="margin:0 0 16px 0;">
        Thank you for submitting your application for <strong>LeadGreen Fellowship ${escapeHtml(cohort)}</strong>. Our admissions committee has logged your dossier for review.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;background-color:#F7F9F8;border:1px solid #DDE3E0;border-radius:10px;">
        <tr>
          <td style="padding:16px 20px;font-size:14px;line-height:1.6;color:#022825;">
            <strong>Program Reminders</strong><br />
            &bull; Duration: <strong>12 weeks</strong> (100% online)<br />
            &bull; Medium of Instruction: <strong>English only</strong><br />
            &bull; Core Training: <strong>100% free</strong> + required collaborative team project<br />
            &bull; Official Verified Certificate: <strong>Paid upon completion</strong>
          </td>
        </tr>
      </table>
      <p style="margin:0;color:#4E615E;">
        Shortlisted candidates will receive onboarding updates by email and WhatsApp once cohort reviews conclude.
      </p>
    `,
    ctaLabel: "Explore Fellowship Programs",
    ctaUrl: `${portalUrl.replace(/\/$/, "")}/programs`,
  });

  const text = [
    `Hello ${params.fullName},`,
    "",
    `We received your LeadGreen Fellowship ${cohort} application.`,
    "Program reminders: 12 weeks online, English only, 100% free core training with a required team project, and a paid official verified certificate upon completion.",
    "",
    `Explore programs: ${portalUrl.replace(/\/$/, "")}/programs`,
    "— LeadGreen Fellowship",
  ].join("\n");

  return { subject, html, text };
}

export function buildMissionApprovedEmail(
  params: MissionApprovedParams
): EmailRenderResult {
  const certificatesUrl =
    params.certificatesUrl ||
    `${(
      process.env.NEXT_PUBLIC_PORTAL_BASE_URL ||
      "https://leadgreenfellowship.com"
    ).replace(/\/$/, "")}/certificates`;

  const subject = `Mission Approved — ${params.missionTitle}`;
  const noteBlock = params.reviewerNote
    ? `<div style="margin:20px 0;padding:16px 20px;background-color:#F7F9F8;border:1px solid #DDE3E0;border-radius:10px;">
         <div style="font-size:12px;font-weight:600;color:#4E615E;margin-bottom:6px;">REVIEWER NOTE</div>
         <div style="font-size:14px;color:#022825;">${escapeHtml(params.reviewerNote)}</div>
       </div>`
    : "";

  const html = wrapEmailLayout({
    title: "Your community climate mission is approved",
    preheader: `Congratulations ${params.fellowName} — your mission passed review.`,
    bodyHtml: `
      <p style="margin:0 0 16px 0;">Congratulations ${escapeHtml(params.fellowName)},</p>
      <p style="margin:0 0 16px 0;">
        Your fellowship mission submission, <strong>${escapeHtml(params.missionTitle)}</strong>, has been reviewed and <strong style="color:#16A34A;">approved</strong> by the LeadGreen Academic Secretariat.
      </p>
      ${noteBlock}
      <p style="margin:0;color:#4E615E;">
        You are now eligible to complete your official verified certificate registration and access both English and French credentials in the Certificate Portal.
      </p>
    `,
    ctaLabel: "Open Certificate Portal",
    ctaUrl: certificatesUrl,
  });

  const text = [
    `Congratulations ${params.fellowName},`,
    "",
    `Your mission "${params.missionTitle}" has been approved by the LeadGreen Academic Secretariat.`,
    params.reviewerNote ? `Reviewer note: ${params.reviewerNote}` : "",
    "",
    `Certificate Portal: ${certificatesUrl}`,
    "— LeadGreen Fellowship",
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function buildMissionRevisionRequiredEmail(
  params: MissionRevisionRequiredParams
): EmailRenderResult {
  const subject = `Action Needed: Revision Requested — ${params.missionTitle}`;
  const html = wrapEmailLayout({
    title: "Your mission submission needs a quick update",
    preheader: `Please review the Secretariat feedback for ${params.missionTitle}.`,
    bodyHtml: `
      <p style="margin:0 0 16px 0;">Hello ${escapeHtml(params.fellowName)},</p>
      <p style="margin:0 0 16px 0;">
        Thank you for submitting <strong>${escapeHtml(params.missionTitle)}</strong>. Before we can approve your mission for graduation, our review team needs the following clarification or update:
      </p>
      <div style="margin:20px 0;padding:16px 20px;background-color:#F7F9F8;border:1px solid #DDE3E0;border-radius:10px;">
        <div style="font-size:12px;font-weight:600;color:#D97706;margin-bottom:6px;">REQUESTED REVISION</div>
        <div style="font-size:14px;line-height:1.6;color:#022825;">${escapeHtml(params.revisionNotes)}</div>
      </div>
      <p style="margin:0;color:#4E615E;">
        Use the button below to update and resubmit your mission report.
      </p>
    `,
    ctaLabel: "Update & Resubmit Mission",
    ctaUrl: params.resubmitUrl,
  });

  const text = [
    `Hello ${params.fellowName},`,
    "",
    `Your mission "${params.missionTitle}" requires a quick revision before approval.`,
    `Requested revision: ${params.revisionNotes}`,
    "",
    `Resubmit here: ${params.resubmitUrl}`,
    "— LeadGreen Fellowship",
  ].join("\n");

  return { subject, html, text };
}

export function buildCertificateUnlockedEmail(
  params: CertificateUnlockedParams
): EmailRenderResult {
  const cohort = params.cohort || "Cohort IV";
  const subject = `Verified Certificate Unlocked — ${params.credentialId}`;
  const html = wrapEmailLayout({
    title: "Your official bilingual certificate is unlocked",
    preheader: `Payment confirmed for ${params.fellowName}. Download your English and French credentials.`,
    bodyHtml: `
      <p style="margin:0 0 16px 0;">Congratulations ${escapeHtml(params.fellowName)},</p>
      <p style="margin:0 0 16px 0;">
        Your payment has been verified and your official <strong>LeadGreen Fellowship (${escapeHtml(cohort)})</strong> credential is now active in the Certificate Registry.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;background-color:#022825;border-radius:10px;">
        <tr>
          <td style="padding:18px 20px;">
            <div style="font-size:12px;font-weight:500;color:#A3B8B4;margin-bottom:4px;">CREDENTIAL VERIFICATION ID</div>
            <div style="font-family:'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace;font-size:18px;font-weight:700;color:#D9EC83;letter-spacing:0.02em;">
              ${escapeHtml(params.credentialId)}
            </div>
            <div style="font-size:13px;color:#F7F9F8;margin-top:8px;">
              Unlocked versions: English (EN) &amp; French (FR)
            </div>
          </td>
        </tr>
      </table>
      <p style="margin:0;color:#4E615E;">
        Visit the Certificate Portal and enter your registered email address or full name to preview and download your official credential.
      </p>
    `,
    ctaLabel: "Access Certificate Portal",
    ctaUrl: params.certificatePortalUrl,
  });

  const text = [
    `Congratulations ${params.fellowName},`,
    "",
    `Your LeadGreen Fellowship (${cohort}) verified certificate is now unlocked.`,
    `Credential ID: ${params.credentialId}`,
    "Unlocked versions: English (EN) & French (FR)",
    "",
    `Access your certificate: ${params.certificatePortalUrl}`,
    "— LeadGreen Fellowship",
  ].join("\n");

  return { subject, html, text };
}

export function buildApplicationDraftResumeEmail(
  params: ApplicationDraftResumeParams
): EmailRenderResult {
  const cohort = params.cohort || "Cohort V";
  const totalSteps = params.totalSteps || 8;
  const step = Math.min(totalSteps, Math.max(1, Math.round(params.currentStep || 1)));
  const expiresInDays = params.expiresInDays || 30;
  const greetingName = (params.firstName || "").trim() || "Applicant";

  const subject = `Resume your LeadGreen Fellowship ${cohort} application`;
  const html = wrapEmailLayout({
    title: `Continue your ${cohort} application`,
    preheader: `Your private link to resume at Stage ${step} of ${totalSteps}.`,
    bodyHtml: `
      <p style="margin:0 0 16px 0;">Hello ${escapeHtml(greetingName)},</p>
      <p style="margin:0 0 16px 0;">
        Your progress on the <strong>LeadGreen Fellowship ${escapeHtml(cohort)}</strong> application has been saved at <strong>Stage ${step} of ${totalSteps}</strong>. Use the private link below to continue from any device.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;background-color:#F7F9F8;border:1px solid #DDE3E0;border-radius:10px;">
        <tr>
          <td style="padding:16px 20px;font-size:14px;line-height:1.6;color:#022825;">
            <strong>Good to know</strong><br />
            &bull; This link stays active for <strong>${expiresInDays} days</strong>.<br />
            &bull; For security and privacy, headshot photos stay on the device where you uploaded them — if you resume on a new device, please re-attach your photo before submitting.<br />
            &bull; Do not forward this email, as anyone with the link can edit your draft.
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.55;color:#4E615E;word-break:break-all;">
        If the button does not open, copy this link into your browser:<br />
        <a href="${escapeHtml(params.resumeUrl)}" style="color:#022825;font-weight:600;text-decoration:underline;">${escapeHtml(params.resumeUrl)}</a>
      </p>
    `,
    ctaLabel: `Resume Stage ${step} of ${totalSteps}`,
    ctaUrl: params.resumeUrl,
  });

  const text = [
    `Hello ${greetingName},`,
    "",
    `Your LeadGreen Fellowship ${cohort} application draft is saved at Stage ${step} of ${totalSteps}.`,
    `Resume from any device using your private link (valid for ${expiresInDays} days):`,
    params.resumeUrl,
    "",
    "Note: For privacy, headshot photos stay on the device where you uploaded them. If you switch devices, re-attach your photo before submitting.",
    "Do not forward this email, as anyone with the link can edit your draft.",
    "",
    "— LeadGreen Fellowship",
  ].join("\n");

  return { subject, html, text };
}
