"use client";

import {
  AlertCircle,
  Award,
  Check,
  Copy,
  Globe2,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { LeadGreenRosette } from "@/components/LeadGreenLogo";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import {
  isFirebaseConfigured,
  lookupCertificatePayment,
  type CertificatePaymentRecord,
} from "@/lib/firebase";

type Lang = "EN" | "FR";

const COPY = {
  EN: {
    heading: "Certificate Verification & Bilingual Registry",
    subtitle:
      "Verify official LeadGreen Fellowship graduation credentials backed by live Firestore payment confirmation. Unlocked fellows can access both English and French credentials.",
    lookupHeading: "Look Up a Verified Fellow Record",
    lookupLead:
      "Enter your registered email address or full name (first and last name) to check your certificate status.",
    inputLabel: "Registered Email Address or Full Name",
    inputPlaceholder: "e.g. amina.okafor@example.com or Amina Okafor",
    verifyBtn: "Verify Record",
    verifyingBtn: "Checking Registry...",
    validationHint:
      "Please enter a valid email address or your full name (at least 4 characters).",
    notConfiguredTitle: "Firebase Registry Not Connected Locally",
    notConfiguredBody:
      "Configure NEXT_PUBLIC_FIREBASE_* in .env.local to query live records in the `certificate_payments` collection (protecting all `GLOBAL_LAYOUT*` configuration docs).",
    notFoundTitle: "No Verified Payment Record Found",
    notFoundBody:
      "We could not match that email or full name in the verified certificate registry. Double-check the exact email used during payment or contact support@leadgreenfellowship.com.",
    verifiedTitle: "Verified Credential Active",
    verifiedLead:
      "Payment confirmation is active. Both English (EN) and French (FR) official certificate versions are unlocked for this fellow.",
    credentialIdLabel: "Credential Verification ID",
    cohortLabel: "Graduating Cohort",
    languagesLabel: "Unlocked Versions",
    copyId: "Copy ID",
    copied: "Copied",
    previewTitle: "Certificate of Completion",
    previewOrg: "LeadGreen Fellowship · Pan-African Climate Leadership",
    previewRecipientLabel: "Awarded to",
    previewPlaceholderName: "Verified Fellow Name",
    previewStatement:
      "For successfully completing the LeadGreen Fellowship climate leadership curriculum and documented community climate mission.",
    checkAnother: "Verify another fellow",
  },
  FR: {
    heading: "Vérification de Certificat & Registre Bilingue",
    subtitle:
      "Vérifiez les titres officiels de la Bourse LeadGreen confirmés en direct dans Firestore. Les diplômés vérifiés accèdent aux versions anglaise et française.",
    lookupHeading: "Rechercher un Dossier de Boursier Vérifié",
    lookupLead:
      "Saisissez votre adresse e-mail enregistrée ou votre nom complet (prénom et nom) pour vérifier votre statut.",
    inputLabel: "Adresse E-mail Enregistrée ou Nom Complet",
    inputPlaceholder: "ex. amina.okafor@example.com ou Amina Okafor",
    verifyBtn: "Vérifier le Dossier",
    verifyingBtn: "Vérification en cours...",
    validationHint:
      "Veuillez saisir une adresse e-mail valide ou votre nom complet (au moins 4 caractères).",
    notConfiguredTitle: "Registre Firebase Non Connecté Localement",
    notConfiguredBody:
      "Configurez NEXT_PUBLIC_FIREBASE_* dans .env.local pour interroger la collection `certificate_payments` (tout en protégeant les documents `GLOBAL_LAYOUT*`).",
    notFoundTitle: "Aucun Paiement Vérifié Trouvé",
    notFoundBody:
      "Aucun dossier correspondant n'a été trouvé dans le registre vérifié. Vérifiez l'e-mail utilisé lors du paiement ou écrivez à support@leadgreenfellowship.com.",
    verifiedTitle: "Titre Vérifié et Actif",
    verifiedLead:
      "La confirmation de paiement est active. Les versions officielle anglaise (EN) et française (FR) du certificat sont débloquées.",
    credentialIdLabel: "ID de Vérification du Certificat",
    cohortLabel: "Cohorte Diplômée",
    languagesLabel: "Versions Débloquées",
    copyId: "Copier l'ID",
    copied: "Copié",
    previewTitle: "Certificat de Réussite",
    previewOrg: "Bourse LeadGreen · Leadership Climatique Panafricain",
    previewRecipientLabel: "Décerné à",
    previewPlaceholderName: "Nom du Boursier Vérifié",
    previewStatement:
      "Pour avoir complété avec succès le programme de leadership climatique LeadGreen et la mission communautaire documentée.",
    checkAnother: "Vérifier un autre boursier",
  },
} as const;

export function CertificatePortalClient() {
  const [lang, setLang] = useState<Lang>("EN");
  const [queryText, setQueryText] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [configured, setConfigured] = useState(isFirebaseConfigured());
  const [record, setRecord] = useState<CertificatePaymentRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const dict = COPY[lang];

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleaned = queryText.trim();
    if (cleaned.length < 4) {
      setError(dict.validationHint);
      return;
    }

    setLoading(true);
    setHasSearched(true);

    const res = await lookupCertificatePayment(cleaned);
    setConfigured(res.configured);
    setRecord(res.record);
    setError(res.error ?? null);
    setLoading(false);
  }

  async function copyCredentialId() {
    if (!record) return;
    try {
      await navigator.clipboard.writeText(record.credentialId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="space-y-10">
      {/* Header Band with Bilingual EN / FR Switcher */}
      <section className="border-b border-[#0F4A42] bg-[#012722] text-[#F7F9F8]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              <h1 className="type-display text-[#F7F9F8]">{dict.heading}</h1>
              <p className="mt-4 text-[17px] leading-[1.55] text-[#A3B8B4]">
                {dict.subtitle}
              </p>
            </div>

            <div
              role="group"
              aria-label="Certificate portal language"
              className="inline-flex self-start rounded-full border border-[#0F4A42] bg-[#05332D] p-1"
            >
              {(["EN", "FR"] as const).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#D5FF7B] text-[#012722]"
                        : "text-[#A3B8B4] hover:text-[#F7F9F8]"
                    }`}
                  >
                    <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {code === "EN" ? "English" : "Français"}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Split Workspace: Credential Preview + Verification Panel */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Live Bilingual Credential Preview */}
          <div className="lg:col-span-7">
            <div className="rounded-[16px] border border-[#0F4A42] bg-[#012722] p-6 sm:p-10 text-[#F7F9F8]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#0F4A42] pb-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#D5FF7B] text-[#012722]">
                    <LeadGreenRosette size={26} />
                  </span>
                  <div>
                    <p className="text-[15px] font-bold tracking-[-0.02em] text-[#F7F9F8]">
                      LeadGreen Fellowship
                    </p>
                    <p className="text-[12px] text-[#A3B8B4]">
                      {dict.previewOrg}
                    </p>
                  </div>
                </div>
                <Badge tone="lime">{lang === "EN" ? "EN / FR" : "FR / EN"}</Badge>
              </div>

              <div className="py-10 space-y-4">
                <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[#D5FF7B]">
                  {dict.previewTitle}
                </p>
                <p className="text-[13px] text-[#A3B8B4]">
                  {dict.previewRecipientLabel}
                </p>
                <h2 className="type-display text-[#F7F9F8]">
                  {record ? record.fullName : dict.previewPlaceholderName}
                </h2>
                <p className="max-w-xl text-[15px] leading-relaxed text-[#A3B8B4]">
                  {dict.previewStatement}
                </p>
              </div>

              <div className="grid gap-4 border-t border-[#0F4A42] pt-6 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#A3B8B4]">
                    {dict.cohortLabel}
                  </p>
                  <p className="mt-1 tabular-metrics text-[14px] font-semibold text-[#F7F9F8]">
                    {record ? record.cohort : "Cohort IV"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#A3B8B4]">
                    {dict.credentialIdLabel}
                  </p>
                  <p className="mt-1 tabular-metrics text-[14px] font-semibold text-[#D5FF7B]">
                    {record ? record.credentialId : "LGF-PENDING"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#A3B8B4]">
                    {dict.languagesLabel}
                  </p>
                  <p className="mt-1 tabular-metrics text-[14px] font-semibold text-[#F7F9F8]">
                    English &middot; Français
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Verification Lookup Panel */}
          <div className="lg:col-span-5 space-y-6">
            {!record ? (
              <Card padding="lg" className="space-y-6">
                <div className="space-y-2">
                  <h2 className="type-h2 text-[var(--text-primary)]">
                    {dict.lookupHeading}
                  </h2>
                  <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
                    {dict.lookupLead}
                  </p>
                </div>

                <form onSubmit={handleLookup} className="space-y-4">
                  <Input
                    id="certificateQuery"
                    label={dict.inputLabel}
                    placeholder={dict.inputPlaceholder}
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    required
                  />

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full"
                    pill
                  >
                    {loading ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        {dict.verifyingBtn}
                      </>
                    ) : (
                      <>
                        <Search className="h-4 w-4" aria-hidden="true" />
                        {dict.verifyBtn}
                      </>
                    )}
                  </Button>
                </form>

                {error ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-[10px] border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{error}</span>
                  </div>
                ) : null}

                {hasSearched && !loading && !configured ? (
                  <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
                    <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {dict.notConfiguredTitle}
                    </p>
                    <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {dict.notConfiguredBody}
                    </p>
                  </div>
                ) : null}

                {hasSearched && !loading && configured && !error ? (
                  <div className="rounded-[12px] border border-[#D97706]/35 bg-[#D97706]/10 p-4 space-y-1.5">
                    <p className="text-[14px] font-semibold text-[#9A3412] dark:text-[#FCD34D]">
                      {dict.notFoundTitle}
                    </p>
                    <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {dict.notFoundBody}
                    </p>
                  </div>
                ) : null}
              </Card>
            ) : (
              <Card padding="lg" className="space-y-6">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#012722] text-[#D5FF7B]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <Badge tone="success">{dict.verifiedTitle}</Badge>
                    <h2 className="pt-1 type-h3 text-[var(--text-primary)]">
                      {record.fullName}
                    </h2>
                    <p className="text-[14px] text-[var(--text-secondary)]">
                      {dict.verifiedLead}
                    </p>
                  </div>
                </div>

                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                      {dict.credentialIdLabel}
                    </p>
                    <p className="mt-0.5 tabular-metrics text-[16px] font-bold text-[var(--text-primary)]">
                      {record.credentialId}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={copyCredentialId}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {dict.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {dict.copyId}
                      </>
                    )}
                  </Button>
                </div>

                <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                  <Award className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />
                  <span>
                    {record.cohort} &middot; {record.paymentProvider.toUpperCase()}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setRecord(null);
                    setHasSearched(false);
                    setQueryText("");
                  }}
                  pill
                >
                  {dict.checkAnother}
                </Button>
              </Card>
            )}

            <Card padding="md" className="space-y-3">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                {lang === "EN"
                  ? "Ready to download your official PDF certificate?"
                  : "Prêt à télécharger votre certificat PDF officiel ?"}
              </p>
              <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                {lang === "EN"
                  ? "Paid fellows can generate and download high-resolution English and French PDF certificates in the Certificate Studio."
                  : "Les boursiers vérifiés peuvent générer et télécharger leurs certificats PDF en anglais et en français dans le Studio."}
              </p>
              <ButtonLink
                href="/CertificatePortal.html"
                variant="primary"
                size="sm"
                pill
                className="w-full"
              >
                {lang === "EN"
                  ? "Open Bilingual Certificate Studio"
                  : "Ouvrir le Studio Certificat Bilingue"}
              </ButtonLink>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
