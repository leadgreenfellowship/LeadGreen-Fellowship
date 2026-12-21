import { NextResponse } from "next/server";
import {
  isValidTemplateName,
  sendLeadGreenEmail,
  type SendTemplateRequest,
} from "@/lib/resend-mailer";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface IncomingEmailBody {
  to?: unknown;
  template?: unknown;
  data?: Record<string, unknown>;
}

export async function GET() {
  return NextResponse.json({
    service: "leadgreen-email-api",
    provider: "resend",
    configured: Boolean(process.env.RESEND_API_KEY),
    supportedTemplates: [
      "applicationReceived",
      "missionApproved",
      "missionRevisionRequired",
      "certificateUnlocked",
    ],
  });
}

export async function POST(request: Request) {
  let body: IncomingEmailBody;
  try {
    body = (await request.json()) as IncomingEmailBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const to = typeof body.to === "string" ? body.to.trim() : "";
  if (!to || !EMAIL_PATTERN.test(to)) {
    return NextResponse.json(
      { ok: false, error: "A valid recipient email address (`to`) is required." },
      { status: 400 }
    );
  }

  if (!isValidTemplateName(body.template)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Invalid `template`. Expected one of: applicationReceived, missionApproved, missionRevisionRequired, certificateUnlocked.",
      },
      { status: 400 }
    );
  }

  const data = body.data ?? {};
  const requestPayload = buildValidatedRequest(to, body.template, data);
  if ("error" in requestPayload) {
    return NextResponse.json(
      { ok: false, error: requestPayload.error },
      { status: 400 }
    );
  }

  const outcome = await sendLeadGreenEmail(requestPayload);

  if (!outcome.ok) {
    return NextResponse.json(
      {
        ok: false,
        configured: outcome.configured,
        mode: outcome.mode,
        error: outcome.error || "Email dispatch failed.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      configured: outcome.configured,
      mode: outcome.mode,
      id: outcome.id ?? null,
      to: outcome.to,
      subject: outcome.subject,
      notice: outcome.configured
        ? "Email sent via Resend."
        : "RESEND_API_KEY is not configured locally. Returned safe dry-run preview.",
    },
    { status: 200 }
  );
}

function buildValidatedRequest(
  to: string,
  template: SendTemplateRequest["template"],
  data: Record<string, unknown>
): SendTemplateRequest | { error: string } {
  const str = (key: string): string =>
    typeof data[key] === "string" ? data[key].trim() : "";

  if (template === "applicationReceived") {
    const fullName = str("fullName");
    if (!fullName) {
      return { error: "`data.fullName` is required for applicationReceived." };
    }
    return {
      to,
      template,
      data: {
        fullName,
        cohort: str("cohort") || "Cohort V",
        portalUrl: str("portalUrl") || undefined,
      },
    };
  }

  if (template === "missionApproved") {
    const fellowName = str("fellowName");
    const missionTitle = str("missionTitle");
    if (!fellowName || !missionTitle) {
      return {
        error:
          "`data.fellowName` and `data.missionTitle` are required for missionApproved.",
      };
    }
    return {
      to,
      template,
      data: {
        fellowName,
        missionTitle,
        reviewerNote: str("reviewerNote") || undefined,
        certificatesUrl: str("certificatesUrl") || undefined,
      },
    };
  }

  if (template === "missionRevisionRequired") {
    const fellowName = str("fellowName");
    const missionTitle = str("missionTitle");
    const revisionNotes = str("revisionNotes");
    const resubmitUrl = str("resubmitUrl");
    if (!fellowName || !missionTitle || !revisionNotes || !resubmitUrl) {
      return {
        error:
          "`data.fellowName`, `data.missionTitle`, `data.revisionNotes`, and `data.resubmitUrl` are required for missionRevisionRequired.",
      };
    }
    return {
      to,
      template,
      data: {
        fellowName,
        missionTitle,
        revisionNotes,
        resubmitUrl,
      },
    };
  }

  // certificateUnlocked
  const fellowName = str("fellowName");
  const credentialId = str("credentialId");
  const certificatePortalUrl =
    str("certificatePortalUrl") ||
    `${(
      process.env.NEXT_PUBLIC_PORTAL_BASE_URL ||
      "https://leadgreenfellowship.com"
    ).replace(/\/$/, "")}/certificates`;

  if (!fellowName || !credentialId) {
    return {
      error:
        "`data.fellowName` and `data.credentialId` are required for certificateUnlocked.",
    };
  }

  return {
    to,
    template: "certificateUnlocked",
    data: {
      fellowName,
      cohort: str("cohort") || "Cohort IV",
      credentialId,
      certificatePortalUrl,
    },
  };
}
