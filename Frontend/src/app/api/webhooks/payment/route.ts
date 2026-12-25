import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import {
  buildCertificatePaymentDocId,
  formatDisplayName,
  generateCredentialId,
  isFirebaseConfigured,
  isProtectedCertificateDocId,
  normalizeCohortLabel,
  normalizeEmail,
  normalizeFullName,
} from "@/lib/firebase";
import {
  FieldValue,
  getAdminDb,
  isAdminSdkConfigured,
} from "@/lib/firebase-admin";
import { sendLeadGreenEmail } from "@/lib/resend-mailer";

type PaymentProvider = "paystack" | "selar" | "coachli";

interface NormalizedPaymentEvent {
  provider: PaymentProvider;
  paid: boolean;
  email: string;
  fullName: string;
  reference: string;
  cohort: string;
  amountPaid?: number;
  currency?: string;
  paidAt: string;
  docIdOverride?: string;
}

export async function GET() {
  return NextResponse.json({
    service: "leadgreen-payment-webhook",
    supportedProviders: ["paystack", "selar", "coachli"],
    security: "HMAC-SHA256",
    protectedDocumentPrefix: "GLOBAL_LAYOUT*",
    configured: {
      webhookSecret: Boolean(
        process.env.PAYMENT_WEBHOOK_SECRET ||
          process.env.PAYSTACK_WEBHOOK_SECRET ||
          process.env.SELAR_WEBHOOK_SECRET ||
          process.env.COACHLI_WEBHOOK_SECRET
      ),
      firebase: isFirebaseConfigured(),
      firestoreAdmin: isAdminSdkConfigured(),
      resend: Boolean(process.env.RESEND_API_KEY),
    },
  });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!rawBody) {
    return NextResponse.json(
      { ok: false, error: "Empty webhook payload." },
      { status: 400 }
    );
  }

  const provider = detectProvider(request.headers, rawBody);
  const secret = resolveSecretForProvider(provider);

  if (!secret) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Webhook secret is not configured. Set PAYMENT_WEBHOOK_SECRET in your server environment.",
      },
      { status: 503 }
    );
  }

  const incomingSignature = extractSignatureHeader(request.headers);
  if (!incomingSignature) {
    return NextResponse.json(
      { ok: false, error: "Missing HMAC SHA-256 webhook signature header." },
      { status: 401 }
    );
  }

  if (!verifyHmacSha256(rawBody, incomingSignature, secret)) {
    return NextResponse.json(
      { ok: false, error: "Invalid HMAC SHA-256 webhook signature." },
      { status: 401 }
    );
  }

  let parsedPayload: Record<string, unknown>;
  try {
    parsedPayload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Webhook payload is not valid JSON." },
      { status: 400 }
    );
  }

  const normalized = normalizeProviderPayload(provider, parsedPayload);

  if (!normalized.paid) {
    return NextResponse.json(
      {
        ok: true,
        ignored: true,
        provider,
        reason: "Event is not a completed payment confirmation.",
      },
      { status: 200 }
    );
  }

  if (!normalized.email || !normalized.fullName) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Verified payment payload must contain both payer email and full name.",
      },
      { status: 422 }
    );
  }

  if (
    normalized.docIdOverride &&
    isProtectedCertificateDocId(normalized.docIdOverride)
  ) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Operation blocked: GLOBAL_LAYOUT* configuration documents are strictly read-only.",
      },
      { status: 403 }
    );
  }

  const cleanEmail = normalizeEmail(normalized.email);
  const cleanDisplayName = formatDisplayName(normalized.fullName);
  const cleanNormalizedName = normalizeFullName(cleanDisplayName);
  const cleanCohort = normalizeCohortLabel(normalized.cohort);
  const credentialId = generateCredentialId(normalized.reference, cleanCohort);
  const safeDocId = buildCertificatePaymentDocId(
    cleanEmail,
    cleanDisplayName,
    cleanCohort
  );

  // Double guard before write
  if (isProtectedCertificateDocId(safeDocId)) {
    return NextResponse.json(
      { ok: false, error: "Protected document ID collision blocked." },
      { status: 403 }
    );
  }

  // Server-side writes now require Firebase Admin SDK credentials (Firestore rules reject
  // unauthenticated client writes). Fail closed with a clear 503 so providers retry once fixed.
  let adminDb: ReturnType<typeof getAdminDb> = null;
  try {
    adminDb = getAdminDb();
  } catch (adminInitErr) {
    console.error(
      "Firebase Admin SDK initialization failed:",
      adminInitErr instanceof Error ? adminInitErr.message : adminInitErr
    );
  }
  if (!adminDb) {
    return NextResponse.json(
      {
        ok: false,
        code: "FIREBASE_ADMIN_NOT_CONFIGURED",
        error:
          "Payment webhook persistence is disabled: configure FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) in the server environment.",
      },
      { status: 503 }
    );
  }

  try {
    await adminDb
      .collection("certificate_payments")
      .doc(safeDocId)
      .set(
        {
          fullName: cleanDisplayName,
          normalizedName: cleanNormalizedName,
          email: cleanEmail,
          normalizedEmail: cleanEmail,
          cohort: cleanCohort,
          credentialId,
          paymentProvider: normalized.provider,
          paymentReference: normalized.reference,
          amount:
            typeof normalized.amountPaid === "number" ? normalized.amountPaid : 0,
          amountPaid: normalized.amountPaid,
          currency: normalized.currency,
          status: "paid",
          languagesUnlocked: ["EN", "FR"],
          paidAt: normalized.paidAt,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  } catch (persistErr) {
    console.error(
      "Payment webhook persistence failed:",
      persistErr instanceof Error ? persistErr.message : persistErr
    );
    return NextResponse.json(
      {
        ok: false,
        code: "FIRESTORE_WRITE_FAILED",
        error: "Unable to persist verified payment record. Provider should retry.",
      },
      { status: 503 }
    );
  }

  const persistence = { persisted: true, docId: safeDocId };

  const portalBase = (
    process.env.NEXT_PUBLIC_PORTAL_BASE_URL ||
    "https://leadgreenfellowship.com"
  ).replace(/\/$/, "");

  const emailDispatch = await sendLeadGreenEmail({
    to: cleanEmail,
    template: "certificateUnlocked",
    data: {
      fellowName: cleanDisplayName,
      cohort: cleanCohort,
      credentialId,
      certificatePortalUrl: `${portalBase}/certificates`,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      provider: normalized.provider,
      deduplicatedDocId: persistence.docId,
      persistedToFirestore: persistence.persisted,
      credentialId,
      emailDispatch: {
        ok: emailDispatch.ok,
        mode: emailDispatch.mode,
        id: emailDispatch.id ?? null,
      },
    },
    { status: 200 }
  );
}

/* ============================================================================
 * Signature & Provider Payload Helpers
 * ========================================================================== */

function detectProvider(headers: Headers, rawBody: string): PaymentProvider {
  if (headers.get("x-paystack-signature")) return "paystack";
  if (headers.get("x-selar-signature")) return "selar";
  if (headers.get("x-coachli-signature")) return "coachli";

  const explicit = (headers.get("x-payment-provider") ?? "").toLowerCase();
  if (explicit === "paystack" || explicit === "selar" || explicit === "coachli") {
    return explicit;
  }

  try {
    const parsed = JSON.parse(rawBody) as Record<string, unknown>;
    const declared = String(parsed.provider ?? "").toLowerCase();
    if (declared === "paystack" || declared === "selar" || declared === "coachli") {
      return declared;
    }
    if (typeof parsed.event === "string" && parsed.event.startsWith("charge.")) {
      return "paystack";
    }
    if (parsed.order_reference || parsed.selar_order_id) {
      return "selar";
    }
  } catch {
    // Fallback below
  }
  return "coachli";
}

function resolveSecretForProvider(provider: PaymentProvider): string {
  if (provider === "paystack" && process.env.PAYSTACK_WEBHOOK_SECRET) {
    return process.env.PAYSTACK_WEBHOOK_SECRET;
  }
  if (provider === "selar" && process.env.SELAR_WEBHOOK_SECRET) {
    return process.env.SELAR_WEBHOOK_SECRET;
  }
  if (provider === "coachli" && process.env.COACHLI_WEBHOOK_SECRET) {
    return process.env.COACHLI_WEBHOOK_SECRET;
  }
  return process.env.PAYMENT_WEBHOOK_SECRET ?? "";
}

function extractSignatureHeader(headers: Headers): string {
  return (
    headers.get("x-paystack-signature") ||
    headers.get("x-selar-signature") ||
    headers.get("x-coachli-signature") ||
    headers.get("x-webhook-signature") ||
    headers.get("x-leadgreen-signature") ||
    ""
  ).trim();
}

function verifyHmacSha256(
  rawBody: string,
  providedSignature: string,
  secret: string
): boolean {
  const cleaned = providedSignature.replace(/^sha256=/i, "").trim();
  const expectedHex = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const providedBuf = Buffer.from(cleaned, "utf8");
  const expectedBuf = Buffer.from(expectedHex, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(providedBuf, expectedBuf);
}

function getRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function readString(...values: unknown[]): string {
  for (const val of values) {
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return "";
}

function normalizeProviderPayload(
  provider: PaymentProvider,
  payload: Record<string, unknown>
): NormalizedPaymentEvent {
  const data = getRecord(payload.data);
  const customer = getRecord(data.customer ?? payload.customer);
  const metadata = getRecord(data.metadata ?? payload.metadata);

  if (provider === "paystack") {
    const eventName = readString(payload.event).toLowerCase();
    const status = readString(data.status).toLowerCase();
    const paid = eventName === "charge.success" || status === "success";
    const firstName = readString(customer.first_name, metadata.firstName);
    const lastName = readString(customer.last_name, metadata.lastName);
    const combinedName = `${firstName} ${lastName}`.trim();
    const rawAmount = typeof data.amount === "number" ? data.amount / 100 : undefined;

    return {
      provider: "paystack",
      paid,
      email: readString(customer.email, metadata.email, payload.email),
      fullName: readString(metadata.fullName, metadata.full_name, combinedName),
      reference: readString(data.reference, payload.reference, `PS-${Date.now()}`),
      cohort: readString(metadata.cohort, "Cohort IV"),
      amountPaid: rawAmount,
      currency: readString(data.currency, "NGN"),
      paidAt: readString(data.paid_at, new Date().toISOString()),
      docIdOverride: readString(metadata.docId, payload.docId) || undefined,
    };
  }

  if (provider === "selar") {
    const status = readString(
      payload.status,
      data.status,
      payload.payment_status,
      "completed"
    ).toLowerCase();
    const paid =
      status === "completed" ||
      status === "paid" ||
      status === "success" ||
      status === "successful";
    const amountRaw =
      typeof payload.amount === "number"
        ? payload.amount
        : typeof data.amount === "number"
          ? data.amount
          : undefined;

    return {
      provider: "selar",
      paid,
      email: readString(customer.email, payload.customer_email, payload.email),
      fullName: readString(
        customer.fullname,
        customer.name,
        payload.customer_name,
        payload.fullName
      ),
      reference: readString(
        payload.order_reference,
        payload.reference,
        data.reference,
        `SLR-${Date.now()}`
      ),
      cohort: readString(metadata.cohort, payload.cohort, "Cohort IV"),
      amountPaid: amountRaw,
      currency: readString(payload.currency, data.currency, "USD"),
      paidAt: readString(payload.paid_at, payload.created_at, new Date().toISOString()),
      docIdOverride: readString(metadata.docId, payload.docId) || undefined,
    };
  }

  // Coachli (or unified gateway fallback)
  const status = readString(
    payload.status,
    data.status,
    payload.paymentStatus,
    "paid"
  ).toLowerCase();
  const paid =
    status === "paid" ||
    status === "success" ||
    status === "successful" ||
    status === "completed";
  const amountRaw =
    typeof payload.amount === "number"
      ? payload.amount
      : typeof data.amount === "number"
        ? data.amount
        : undefined;

  return {
    provider: "coachli",
    paid,
    email: readString(
      payload.email,
      customer.email,
      data.email,
      metadata.email
    ),
    fullName: readString(
      payload.full_name,
      payload.fullName,
      payload.name,
      customer.name,
      data.fullName
    ),
    reference: readString(
      payload.reference,
      payload.transaction_id,
      data.reference,
      `CHL-${Date.now()}`
    ),
    cohort: readString(payload.cohort, metadata.cohort, "Cohort IV"),
    amountPaid: amountRaw,
    currency: readString(payload.currency, data.currency, "USD"),
    paidAt: readString(payload.paid_at, payload.created_at, new Date().toISOString()),
    docIdOverride: readString(metadata.docId, payload.docId) || undefined,
  };
}
