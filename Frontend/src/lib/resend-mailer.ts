import { Resend } from "resend";
import {
  buildApplicationReceivedEmail,
  buildCertificateUnlockedEmail,
  buildMissionApprovedEmail,
  buildMissionRevisionRequiredEmail,
  type ApplicationReceivedParams,
  type CertificateUnlockedParams,
  type EmailRenderResult,
  type EmailTemplateName,
  type MissionApprovedParams,
  type MissionRevisionRequiredParams,
} from "./email-templates";

export type SendTemplateRequest =
  | {
      to: string;
      template: "applicationReceived";
      data: ApplicationReceivedParams;
    }
  | {
      to: string;
      template: "missionApproved";
      data: MissionApprovedParams;
    }
  | {
      to: string;
      template: "missionRevisionRequired";
      data: MissionRevisionRequiredParams;
    }
  | {
      to: string;
      template: "certificateUnlocked";
      data: CertificateUnlockedParams;
    };

export interface SendEmailOutcome {
  ok: boolean;
  configured: boolean;
  mode: "live" | "dry-run";
  id?: string;
  subject: string;
  to: string;
  error?: string;
}

export function renderEmailTemplate(
  req: SendTemplateRequest
): EmailRenderResult {
  switch (req.template) {
    case "applicationReceived":
      return buildApplicationReceivedEmail(req.data);
    case "missionApproved":
      return buildMissionApprovedEmail(req.data);
    case "missionRevisionRequired":
      return buildMissionRevisionRequiredEmail(req.data);
    case "certificateUnlocked":
      return buildCertificateUnlockedEmail(req.data);
  }
}

export function isValidTemplateName(value: unknown): value is EmailTemplateName {
  return (
    value === "applicationReceived" ||
    value === "missionApproved" ||
    value === "missionRevisionRequired" ||
    value === "certificateUnlocked"
  );
}

export async function sendLeadGreenEmail(
  req: SendTemplateRequest
): Promise<SendEmailOutcome> {
  const rendered = renderEmailTemplate(req);
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.EMAIL_FROM ||
    "LeadGreen Fellowship <noreply@leadgreenfellowship.com>";
  const replyTo =
    process.env.EMAIL_REPLY_TO || "support@leadgreenfellowship.com";

  if (!apiKey) {
    return {
      ok: true,
      configured: false,
      mode: "dry-run",
      subject: rendered.subject,
      to: req.to,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: [req.to],
      replyTo,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    if (error) {
      return {
        ok: false,
        configured: true,
        mode: "live",
        subject: rendered.subject,
        to: req.to,
        error: error.message,
      };
    }

    return {
      ok: true,
      configured: true,
      mode: "live",
      id: data?.id,
      subject: rendered.subject,
      to: req.to,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      mode: "live",
      subject: rendered.subject,
      to: req.to,
      error: err instanceof Error ? err.message : "Failed to dispatch email.",
    };
  }
}
