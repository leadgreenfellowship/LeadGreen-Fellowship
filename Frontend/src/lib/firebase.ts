import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  setDoc,
  serverTimestamp,
  query,
  where,
  limit,
  type Firestore,
  type Timestamp,
  type FieldValue,
} from "firebase/firestore";

/* ============================================================================
 * LeadGreen Fellowship — Typed Firestore Collection Models
 * Shared with existing `leadgreen-fellowship` Firebase project without
 * disturbing LeadGreen V1 production documents.
 * ========================================================================== */

export const COLLECTIONS = {
  ALUMNI: "alumni",
  APPLICATIONS: "cohort_5_applications",
  LEGACY_APPLICATIONS: "applications",
  ABANDONED_APPLICATIONS: "cohort_5_abandoned_applications",
  LEGACY_ABANDONED_APPLICATIONS: "abandoned_applications",
  CERTIFICATE_PAYMENTS: "certificate_payments",
  MISSIONS: "missions",
} as const;

export interface AlumniRecord {
  id: string;
  name: string;
  cohort: string;
  country?: string;
  city?: string;
  role?: string;
  bio?: string;
  photoURL?: string;
  linkedinUrl?: string;
  isPublic?: boolean;
}

export interface FellowshipApplication {
  cohort: "Cohort V";
  programDurationWeeks: 12;
  mediumOfInstruction: "English";
  checklistProgramDescription: boolean;
  checklistAgeAndEnglish: boolean;
  checklistPracticalMission: boolean;
  checklistCertificateFee: boolean;
  checklistAccurateInfo: boolean;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  whatsapp: string;
  country: string;
  city: string;
  age: number;
  englishProficiency: "Yes" | "No";
  languages: "English";
  referralSource: string;
  currentStatus: string;
  fieldOfStudy: string;
  environmentalInterests: string[];
  actionPlan30Days: string;
  leadMissionInterest: "Yes" | "No";
  whyCohortV: string;
  weeklyHours: string;
  commitFullDuration: "Yes" | "No";
  participateMission: "Yes" | "No";
  teamProjectComfortable: "Yes" | "No";
  certificateFeeAcknowledged: "Yes" | "No";
  declarationConsent: boolean;
  applicationStatus: "pending" | "shortlisted" | "accepted" | "rejected";
  submittedAt?: Timestamp | FieldValue;
}

export interface AbandonedApplicationDraft {
  fullName: string;
  email: string;
  whatsapp: string;
  country: string;
  city: string;
  cohort: "Cohort V";
  abandonedAt?: Timestamp | FieldValue;
}

export interface CertificatePaymentRecord {
  id?: string;
  fullName: string;
  normalizedName: string;
  email: string;
  normalizedEmail: string;
  cohort: string;
  credentialId: string;
  paymentProvider: "paystack" | "selar" | "coachli" | "manual";
  paymentReference: string;
  amountPaid?: number;
  currency?: string;
  status: "verified" | "paid";
  languagesUnlocked: ("EN" | "FR")[];
  paidAt?: string;
  updatedAt?: Timestamp | FieldValue;
}

export interface MissionSubmission {
  id?: string;
  fellowName: string;
  fellowEmail: string;
  cohort: string;
  missionTitle: string;
  country: string;
  summary: string;
  photoUrls: string[];
  reviewStatus: "pending" | "approved" | "revision_required";
  reviewerNote?: string;
  submittedAt?: Timestamp | FieldValue;
}

/* ============================================================================
 * Configuration & African 3G/4G Resilient Firestore Initialization
 * ========================================================================== */

const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    "AIzaSyA5lPT8Fyp265fvebWq4BelNE0dYxuWvCE",
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "leadgreen-fellowship.firebaseapp.com",
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "leadgreen-fellowship",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    "leadgreen-fellowship.firebasestorage.app",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "639331926711",
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    "1:639331926711:web:03d9d47c8b33cef84a0332",
};

let cachedDb: Firestore | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

export function getDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = getFirebaseApp();
  if (!app) return null;

  try {
    // Long-polling prevents WebChannel stalls on constrained mobile networks across Africa.
    cachedDb = initializeFirestore(app, {
      experimentalForceLongPolling: true,
    });
  } catch {
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}

/* ============================================================================
 * Normalization, Deduplication & Protection Guards
 * ========================================================================== */

export function isProtectedCertificateDocId(docId: string): boolean {
  return docId.trim().toUpperCase().startsWith("GLOBAL_LAYOUT");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().replace(/\s+/g, "");
}

export function normalizeFullName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function formatDisplayName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function normalizeCohortLabel(raw?: string): string {
  const cleaned = (raw ?? "").trim();
  if (!cleaned) return "LeadGreen Fellow";
  const lower = cleaned.toLowerCase();
  if (lower === "1" || lower === "cohort 1" || lower === "cohort i")
    return "Cohort I";
  if (lower === "2" || lower === "cohort 2" || lower === "cohort ii")
    return "Cohort II";
  if (lower === "3" || lower === "cohort 3" || lower === "cohort iii")
    return "Cohort III";
  if (lower === "4" || lower === "cohort 4" || lower === "cohort iv")
    return "Cohort IV";
  if (lower === "5" || lower === "cohort 5" || lower === "cohort v")
    return "Cohort V";
  return cleaned;
}

/**
 * Generates a deterministic, deduplicated Firestore doc ID for `certificate_payments`.
 * Explicitly prefixed with `cert_` so it can never collide with `GLOBAL_LAYOUT*`.
 */
export function buildCertificatePaymentDocId(
  email: string,
  fullName: string,
  cohort = "Cohort IV"
): string {
  const emailKey = normalizeEmail(email).replace(/[^a-z0-9]/g, "_");
  const nameKey = normalizeFullName(fullName).replace(/[^a-z0-9]/g, "_");
  const cohortKey = normalizeCohortLabel(cohort)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "_");
  const baseKey = emailKey || nameKey || "unknown_fellow";
  const docId = `cert_${cohortKey}_${baseKey}`.slice(0, 120);

  if (isProtectedCertificateDocId(docId)) {
    throw new Error("Refusing to write to a protected GLOBAL_LAYOUT document.");
  }
  return docId;
}

export function generateCredentialId(
  reference: string,
  cohort = "Cohort IV"
): string {
  const cohortCode = normalizeCohortLabel(cohort)
    .replace(/^Cohort\s+/i, "C")
    .replace(/[^A-Z0-9]/gi, "")
    .toUpperCase();
  const suffix = reference
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(-8)
    .toUpperCase()
    .padStart(6, "0");
  return `LGF-${cohortCode || "FELLOW"}-${suffix}`;
}

/* ============================================================================
 * Data Access Helpers (Resilient Client & Server Operations)
 * ========================================================================== */

export async function fetchPublicAlumni(): Promise<{
  configured: boolean;
  records: AlumniRecord[];
  error?: string;
}> {
  const db = getDb();
  if (!db) {
    return { configured: false, records: [] };
  }

  try {
    const snap = await getDocs(collection(db, COLLECTIONS.ALUMNI));
    const records: AlumniRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.isPublic === false) return;
      const name = String(data.name ?? data.fullName ?? "").trim();
      if (!name) return;
      records.push({
        id: docSnap.id,
        name,
        cohort: normalizeCohortLabel(
          typeof data.cohort === "string" ? data.cohort : undefined
        ),
        country: typeof data.country === "string" ? data.country.trim() : "",
        city: typeof data.city === "string" ? data.city.trim() : "",
        role: typeof data.role === "string" ? data.role.trim() : "",
        bio: typeof data.bio === "string" ? data.bio.trim() : "",
        photoURL: typeof data.photoURL === "string" ? data.photoURL.trim() : "",
        linkedinUrl:
          typeof data.linkedinUrl === "string" ? data.linkedinUrl.trim() : "",
        isPublic: data.isPublic !== false,
      });
    });

    records.sort((a, b) => a.name.localeCompare(b.name));
    return { configured: true, records };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to load alumni directory.";
    return { configured: true, records: [], error: message };
  }
}

export async function saveAbandonedApplicationDraft(
  draft: Omit<AbandonedApplicationDraft, "abandonedAt">
): Promise<string | null> {
  const db = getDb();
  if (!db) return null;
  const ref = await addDoc(collection(db, COLLECTIONS.ABANDONED_APPLICATIONS), {
    ...draft,
    abandonedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function deleteAbandonedApplicationDraft(
  draftId: string
): Promise<void> {
  const db = getDb();
  if (!db || !draftId) return;
  await deleteDoc(doc(db, COLLECTIONS.ABANDONED_APPLICATIONS, draftId));
}

export async function submitFellowshipApplication(
  payload: Omit<FellowshipApplication, "submittedAt" | "applicationStatus">
): Promise<{ ok: boolean; docId?: string; configured: boolean; error?: string }> {
  const db = getDb();
  if (!db) {
    return {
      ok: false,
      configured: false,
      error:
        "Firebase environment variables are not configured yet. Add NEXT_PUBLIC_FIREBASE_* values in .env.local to submit live applications.",
    };
  }

  try {
    const ref = await addDoc(collection(db, COLLECTIONS.APPLICATIONS), {
      ...payload,
      applicationStatus: "pending",
      submittedAt: serverTimestamp(),
    });
    return { ok: true, docId: ref.id, configured: true };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error:
        err instanceof Error ? err.message : "Failed to submit application.",
    };
  }
}

export async function lookupCertificatePayment(searchInput: string): Promise<{
  configured: boolean;
  record: CertificatePaymentRecord | null;
  error?: string;
}> {
  const db = getDb();
  if (!db) {
    return { configured: false, record: null };
  }

  const trimmed = searchInput.trim();
  const isEmail = trimmed.includes("@");
  const normalizedQueryEmail = normalizeEmail(trimmed);
  const normalizedQueryName = normalizeFullName(trimmed);

  try {
    // Fast indexed lookup first if querying by exact normalized email
    if (isEmail) {
      const emailSnap = await getDocs(
        query(
          collection(db, COLLECTIONS.CERTIFICATE_PAYMENTS),
          where("normalizedEmail", "==", normalizedQueryEmail),
          limit(5)
        )
      );
      for (const d of emailSnap.docs) {
        if (isProtectedCertificateDocId(d.id)) continue;
        return {
          configured: true,
          record: mapPaymentDoc(d.id, d.data()),
        };
      }
    }

    // Fallback scan to match legacy records stored with mixed-case email or fullName
    const allSnap = await getDocs(
      collection(db, COLLECTIONS.CERTIFICATE_PAYMENTS)
    );
    for (const d of allSnap.docs) {
      if (isProtectedCertificateDocId(d.id)) continue;
      const data = d.data();
      const docEmail = normalizeEmail(
        String(data.email ?? data.normalizedEmail ?? "")
      );
      const docName = normalizeFullName(
        String(data.fullName ?? data.name ?? data.normalizedName ?? "")
      );

      if (isEmail && docEmail && docEmail === normalizedQueryEmail) {
        return { configured: true, record: mapPaymentDoc(d.id, data) };
      }
      if (!isEmail && docName && docName === normalizedQueryName) {
        return { configured: true, record: mapPaymentDoc(d.id, data) };
      }
    }

    return { configured: true, record: null };
  } catch (err) {
    return {
      configured: true,
      record: null,
      error:
        err instanceof Error
          ? err.message
          : "Unable to query certificate registry.",
    };
  }
}

export async function upsertVerifiedCertificatePayment(
  record: Omit<CertificatePaymentRecord, "id" | "updatedAt">
): Promise<{ persisted: boolean; docId: string; reason?: string }> {
  const docId = buildCertificatePaymentDocId(
    record.email,
    record.fullName,
    record.cohort
  );
  if (isProtectedCertificateDocId(docId)) {
    throw new Error("Protected GLOBAL_LAYOUT document cannot be overwritten.");
  }

  const db = getDb();
  if (!db) {
    return {
      persisted: false,
      docId,
      reason: "Firebase client credentials are not configured in environment.",
    };
  }

  await setDoc(
    doc(db, COLLECTIONS.CERTIFICATE_PAYMENTS, docId),
    {
      ...record,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return { persisted: true, docId };
}

function mapPaymentDoc(
  id: string,
  data: Record<string, unknown>
): CertificatePaymentRecord {
  const fullName = String(data.fullName ?? data.name ?? "LeadGreen Fellow");
  const email = String(data.email ?? "");
  const cohort = normalizeCohortLabel(
    typeof data.cohort === "string" ? data.cohort : "Cohort IV"
  );
  const paymentReference = String(
    data.paymentReference ?? data.reference ?? id
  );
  const credentialId = String(
    data.credentialId ?? generateCredentialId(paymentReference, cohort)
  );
  const providerRaw = String(data.paymentProvider ?? data.provider ?? "manual")
    .toLowerCase()
    .trim();
  const paymentProvider: CertificatePaymentRecord["paymentProvider"] =
    providerRaw === "paystack" ||
    providerRaw === "selar" ||
    providerRaw === "coachli"
      ? providerRaw
      : "manual";

  return {
    id,
    fullName,
    normalizedName: normalizeFullName(fullName),
    email,
    normalizedEmail: normalizeEmail(email),
    cohort,
    credentialId,
    paymentProvider,
    paymentReference,
    amountPaid:
      typeof data.amountPaid === "number" ? data.amountPaid : undefined,
    currency: typeof data.currency === "string" ? data.currency : undefined,
    status: "verified",
    languagesUnlocked: ["EN", "FR"],
    paidAt: typeof data.paidAt === "string" ? data.paidAt : undefined,
  };
}
