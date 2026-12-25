import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type Credential,
} from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/* ============================================================================
 * LeadGreen Fellowship — Server-only Firebase Admin SDK
 *
 * Used by API routes that must write to `certificate_payments` WITHOUT a
 * signed-in admin user (e.g. payment provider webhooks). Admin SDK writes
 * bypass Firestore Security Rules, which now require `request.auth != null`
 * for all client writes (closing the unauthenticated payment-fraud hole).
 *
 * Credentials (server environment only — never NEXT_PUBLIC_*):
 *   Option A: FIREBASE_SERVICE_ACCOUNT_JSON  (full service-account JSON, single line)
 *   Option B: FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 * ========================================================================== */

function normalizePrivateKey(value: string | undefined): string {
  return String(value || "").replace(/\\n/g, "\n");
}

export function isAdminSdkConfigured(): boolean {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return true;
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

function buildCredential(): Credential {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    const parsed = JSON.parse(rawJson) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
      [key: string]: unknown;
    };
    if (parsed.private_key) {
      parsed.private_key = normalizePrivateKey(parsed.private_key);
    }
    return cert(parsed as Parameters<typeof cert>[0]);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  if (projectId && clientEmail && privateKey) {
    return cert({ projectId, clientEmail, privateKey });
  }

  return applicationDefault();
}

export function getAdminDb(): Firestore | null {
  if (!isAdminSdkConfigured()) return null;
  const existing = getApps();
  if (existing.length > 0) {
    return getFirestore(existing[0] as App);
  }
  const app = initializeApp({
    credential: buildCredential(),
    projectId: process.env.FIREBASE_PROJECT_ID || undefined,
  });
  return getFirestore(app);
}

export { FieldValue } from "firebase-admin/firestore";
