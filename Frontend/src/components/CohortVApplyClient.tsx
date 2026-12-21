"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import {
  deleteAbandonedApplicationDraft,
  isFirebaseConfigured,
  saveAbandonedApplicationDraft,
  submitFellowshipApplication,
} from "@/lib/firebase";

const ENVIRONMENTAL_AREAS = [
  "Waste Management & Recycling",
  "Reforestation & Urban Greening",
  "Clean Energy & Energy Efficiency",
  "Water Conservation & Sanitation",
  "Climate Education & Youth Advocacy",
  "Sustainable Agriculture & Food Systems",
  "Climate Adaptation & Resilience",
] as const;

const STAGES = [
  { step: 1, title: "Eligibility & Profile" },
  { step: 2, title: "Background & Climate Action" },
  { step: 3, title: "Team Project & Declaration" },
] as const;

export function CohortVApplyClient() {
  const [stage, setStage] = useState<number>(1);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedDocId, setSubmittedDocId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);

  // Stage 1: Mandatory Pre-Check & Personal Profile
  const [chkProgram, setChkProgram] = useState(false);
  const [chkAgeEnglish, setChkAgeEnglish] = useState(false);
  const [chkMission, setChkMission] = useState(false);
  const [chkCertificateFee, setChkCertificateFee] = useState(false);
  const [chkAccurate, setChkAccurate] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [ageRaw, setAgeRaw] = useState("");
  const [englishProficiency, setEnglishProficiency] = useState<"" | "Yes" | "No">("");
  const [referralSource, setReferralSource] = useState("");

  // Stage 2: Background & Action Plan
  const [currentStatus, setCurrentStatus] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [actionPlan30Days, setActionPlan30Days] = useState("");
  const [leadMissionInterest, setLeadMissionInterest] = useState<"" | "Yes" | "No">("");
  const [whyCohortV, setWhyCohortV] = useState("");

  // Stage 3: Commitment, Team Project & Certificate Fee Acknowledgment
  const [weeklyHours, setWeeklyHours] = useState("");
  const [commitFullDuration, setCommitFullDuration] = useState<"" | "Yes" | "No">("");
  const [participateMission, setParticipateMission] = useState<"" | "Yes" | "No">("");
  const [certificateFeeAcknowledged, setCertificateFeeAcknowledged] = useState<
    "" | "Yes" | "No"
  >("");
  const [declarationConsent, setDeclarationConsent] = useState(false);

  const parsedAge = ageRaw.trim() === "" ? null : Number(ageRaw.trim());
  const isAgeOverLimit =
    parsedAge !== null && (!Number.isFinite(parsedAge) || parsedAge > 30);
  const isAgeUnderMin =
    parsedAge !== null && Number.isFinite(parsedAge) && parsedAge < 15;
  const isEnglishBlocked = englishProficiency === "No";
  const firebaseReady = isFirebaseConfigured();

  function toggleInterest(area: string) {
    setSelectedInterests((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  }

  function validateStage1(): string | null {
    if (
      !chkProgram ||
      !chkAgeEnglish ||
      !chkMission ||
      !chkCertificateFee ||
      !chkAccurate
    ) {
      return "Please confirm all five Cohort V eligibility checklist items before continuing.";
    }
    if (!fullName.trim() || !email.trim() || !whatsapp.trim()) {
      return "Full name, email address, and WhatsApp number are required.";
    }
    if (!country.trim() || !city.trim()) {
      return "Country and city of residence are required.";
    }
    if (parsedAge === null || !Number.isFinite(parsedAge)) {
      return "Please enter your current age.";
    }
    if (parsedAge > 30) {
      return "Cohort V is strictly open to young Africans aged 30 and under. Applicants above age 30 cannot proceed.";
    }
    if (parsedAge < 15) {
      return "Please enter a valid applicant age (15–30).";
    }
    if (englishProficiency !== "Yes") {
      return "Cohort V is conducted purely in English. Applicants must be able to speak, understand, and communicate comfortably in English.";
    }
    if (!referralSource) {
      return "Please tell us how you heard about LeadGreen Fellowship.";
    }
    return null;
  }

  function validateStage2(): string | null {
    if (!currentStatus || !fieldOfStudy.trim()) {
      return "Please complete your current status and field of study or work.";
    }
    if (selectedInterests.length === 0) {
      return "Select at least one environmental focus area.";
    }
    if (actionPlan30Days.trim().length < 20) {
      return "Please describe a practical local climate action you could initiate within 30 days (at least 20 characters).";
    }
    if (!leadMissionInterest) {
      return "Please indicate whether you are interested in leading a team mission (Yes or No).";
    }
    if (whyCohortV.trim().length < 20) {
      return "Please share why you are applying for Cohort V (at least 20 characters).";
    }
    return null;
  }

  function validateStage3(): string | null {
    if (!weeklyHours) {
      return "Please select the weekly hours you can commit to the 12-week program.";
    }
    if (commitFullDuration !== "Yes") {
      return "Cohort V requires commitment across the full 12-week schedule.";
    }
    if (participateMission !== "Yes") {
      return "Participation in a collaborative team project is required to graduate from Cohort V.";
    }
    if (certificateFeeAcknowledged !== "Yes") {
      return "Please acknowledge that while the 12-week core training is 100% free, the official verified certificate is paid upon completion.";
    }
    if (!declarationConsent) {
      return "Please confirm the final applicant declaration before submitting.";
    }
    return null;
  }

  async function handleNext() {
    setStageError(null);
    if (stage === 1) {
      const err = validateStage1();
      if (err) {
        setStageError(err);
        return;
      }

      // Capture draft in `abandoned_applications` on Stage 1 completion
      if (!draftId && firebaseReady) {
        try {
          const id = await saveAbandonedApplicationDraft({
            fullName: fullName.trim(),
            email: email.trim(),
            whatsapp: whatsapp.trim(),
            country: country.trim(),
            city: city.trim(),
            cohort: "Cohort V",
          });
          if (id) setDraftId(id);
        } catch {
          // Non-blocking draft persistence
        }
      }
      setStage(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (stage === 2) {
      const err = validateStage2();
      if (err) {
        setStageError(err);
        return;
      }
      setStage(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStageError(null);
    setSubmitError(null);

    // Re-validate ALL 3 stages unconditionally (prevents age > 30 or English bypass)
    const err1 = validateStage1();
    if (err1) {
      setStage(1);
      setStageError(err1);
      return;
    }
    const err2 = validateStage2();
    if (err2) {
      setStage(2);
      setStageError(err2);
      return;
    }
    const err3 = validateStage3();
    if (err3) {
      setStage(3);
      setStageError(err3);
      return;
    }

    setSubmitting(true);

    const nameParts = fullName.trim().split(/\s+/);
    const firstName = nameParts[0] || "Applicant";
    const lastName = nameParts.slice(1).join(" ");

    const result = await submitFellowshipApplication({
      cohort: "Cohort V",
      programDurationWeeks: 12,
      mediumOfInstruction: "English",
      checklistProgramDescription: chkProgram,
      checklistAgeAndEnglish: chkAgeEnglish,
      checklistPracticalMission: chkMission,
      checklistCertificateFee: chkCertificateFee,
      checklistAccurateInfo: chkAccurate,
      firstName,
      lastName,
      fullName: fullName.trim(),
      email: email.trim(),
      whatsapp: whatsapp.trim(),
      country: country.trim(),
      city: city.trim(),
      age: parsedAge as number,
      englishProficiency: "Yes",
      languages: "English",
      referralSource,
      currentStatus,
      fieldOfStudy: fieldOfStudy.trim(),
      environmentalInterests: selectedInterests,
      actionPlan30Days: actionPlan30Days.trim(),
      leadMissionInterest: leadMissionInterest as "Yes" | "No",
      whyCohortV: whyCohortV.trim(),
      weeklyHours,
      commitFullDuration: "Yes",
      participateMission: "Yes",
      teamProjectComfortable: "Yes",
      certificateFeeAcknowledged: "Yes",
      declarationConsent: true,
    });

    if (!result.ok) {
      setSubmitError(
        result.error || "Unable to submit your application right now."
      );
      setSubmitting(false);
      return;
    }

    if (draftId) {
      try {
        await deleteAbandonedApplicationDraft(draftId);
      } catch {
        // Non-blocking cleanup
      }
    }

    // Trigger Resend confirmation email (graceful dry-run if RESEND_API_KEY is unset)
    try {
      await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: email.trim(),
          template: "applicationReceived",
          data: {
            fullName: fullName.trim(),
            cohort: "Cohort V",
          },
        }),
      });
    } catch {
      // Email failure must never roll back a persisted application
    }

    setSubmittedDocId(result.docId ?? "submitted");
    setSubmitting(false);
  }

  if (submittedDocId) {
    return (
      <Card padding="lg" className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-start gap-4">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#012722] text-[#D5FF7B]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-2">
            <h2 className="type-h2 text-[var(--text-primary)]">
              Cohort V Application Submitted
            </h2>
            <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">
              Thank you, <strong className="text-[var(--text-primary)]">{fullName}</strong>. Your
              Cohort V dossier has been recorded in Firestore under reference{" "}
              <code className="tabular-metrics rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[13px] text-[var(--text-primary)]">
                {submittedDocId}
              </code>
              .
            </p>
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 text-[14px] text-[var(--text-secondary)] space-y-1.5">
          <p className="font-semibold text-[var(--text-primary)]">
            What happens next
          </p>
          <p>
            Our admissions team reviews Cohort V applications on a rolling basis.
            Shortlisted applicants aged 30 and under will receive onboarding
            details via email and WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/programs" variant="primary" pill>
            Explore Q1 Programs
          </ButtonLink>
          <ButtonLink href="/fellows" variant="secondary" pill>
            Meet Past Fellows
          </ButtonLink>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left Sidebar: Stage Progress & Locked Rules */}
      <aside className="lg:col-span-4 space-y-6">
        <Card padding="md" className="space-y-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Application Progress
          </h2>
          <ol className="space-y-2.5">
            {STAGES.map((item) => {
              const active = stage === item.step;
              const completed = stage > item.step;
              return (
                <li key={item.step}>
                  <button
                    type="button"
                    onClick={() => {
                      if (item.step < stage) {
                        setStageError(null);
                        setStage(item.step);
                      }
                    }}
                    disabled={item.step > stage}
                    className={`flex w-full items-center gap-3 rounded-[10px] border px-3.5 py-2.5 text-left text-[14px] transition-colors ${
                      active
                        ? "border-[#012722] bg-[#012722] text-[#D5FF7B] font-semibold"
                        : completed
                          ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] cursor-pointer hover:bg-[var(--bg-surface)]"
                          : "border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] opacity-70 cursor-not-allowed"
                    }`}
                  >
                    <span
                      className={`tabular-metrics inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                        active
                          ? "bg-[#D5FF7B] text-[#012722]"
                          : completed
                            ? "bg-[#16A34A] text-white"
                            : "border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {completed ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        item.step
                      )}
                    </span>
                    <span>{item.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card tone="forest" padding="md" className="space-y-3">
          <h2 className="text-[15px] font-semibold text-[#D5FF7B]">
            Cohort V Non-Negotiables
          </h2>
          <ul className="space-y-2.5 text-[13.5px] text-[#F7F9F8]">
            <li>
              <strong className="text-[#D5FF7B]">Duration:</strong> 12 weeks,
              100% online
            </li>
            <li>
              <strong className="text-[#D5FF7B]">Language:</strong> Strictly
              English only
            </li>
            <li>
              <strong className="text-[#D5FF7B]">Age Cap:</strong> 30 years old
              and under (strict max 30)
            </li>
            <li>
              <strong className="text-[#D5FF7B]">Team Project:</strong>{" "}
              Required collaborative community mission
            </li>
            <li>
              <strong className="text-[#D5FF7B]">Fee Structure:</strong> Free
              core training; official verified certificate is paid at completion
            </li>
          </ul>
        </Card>

        {!firebaseReady ? (
          <Card padding="md" className="space-y-2">
            <Badge tone="warning">Local Preview Mode</Badge>
            <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
              <code className="tabular-metrics text-[12px] text-[var(--text-primary)]">
                NEXT_PUBLIC_FIREBASE_*
              </code>{" "}
              env vars are not configured yet. You can test all Cohort V
              eligibility gates locally; connect{" "}
              <code className="tabular-metrics text-[12px] text-[var(--text-primary)]">
                .env.local
              </code>{" "}
              to persist live Firestore records.
            </p>
          </Card>
        ) : null}
      </aside>

      {/* Right Main Form */}
      <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-6" noValidate>
        {stageError ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[12px] border border-[#DC2626]/40 bg-[#DC2626]/10 p-4 text-[14px] text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{stageError}</span>
          </div>
        ) : null}

        {submitError ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[12px] border border-[#DC2626]/40 bg-[#DC2626]/10 p-4 text-[14px] text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        ) : null}

        {/* STAGE 1 */}
        {stage === 1 ? (
          <Card padding="lg" className="space-y-8">
            <div className="space-y-2">
              <h2 className="type-h2 text-[var(--text-primary)]">
                Eligibility Checklist &amp; Applicant Profile
              </h2>
              <p className="text-[14px] text-[var(--text-secondary)]">
                Confirm every Cohort V requirement before entering your personal
                details.
              </p>
            </div>

            <fieldset className="space-y-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <legend className="px-1 text-[13px] font-semibold text-[var(--text-primary)]">
                Mandatory Applicant Checklist
              </legend>
              {[
                {
                  id: "chkProgram",
                  checked: chkProgram,
                  onChange: setChkProgram,
                  label:
                    "I understand that LeadGreen Fellowship Cohort V is a 12-week online climate leadership program.",
                },
                {
                  id: "chkAgeEnglish",
                  checked: chkAgeEnglish,
                  onChange: setChkAgeEnglish,
                  label:
                    "I confirm I am aged 30 or under and can speak, understand, and communicate comfortably in English.",
                },
                {
                  id: "chkMission",
                  checked: chkMission,
                  onChange: setChkMission,
                  label:
                    "I understand that participating in a collaborative community team project is required to graduate.",
                },
                {
                  id: "chkCertificateFee",
                  checked: chkCertificateFee,
                  onChange: setChkCertificateFee,
                  label:
                    "I acknowledge that the 12-week core training is 100% free, while the official verified certificate is paid upon completion.",
                },
                {
                  id: "chkAccurate",
                  checked: chkAccurate,
                  onChange: setChkAccurate,
                  label:
                    "I confirm all information I provide in this application is truthful and accurate.",
                },
              ].map((item) => (
                <label
                  key={item.id}
                  htmlFor={item.id}
                  className="flex cursor-pointer items-start gap-3 text-[14px] text-[var(--text-primary)]"
                >
                  <input
                    id={item.id}
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 rounded-[4px] accent-[#012722]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </fieldset>

            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                id="fullName"
                label="Full Name"
                placeholder="e.g. Amina Okafor"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                id="email"
                type="email"
                label="Email Address"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                id="whatsapp"
                type="tel"
                label="WhatsApp Number (with country code)"
                placeholder="e.g. +234 800 000 0000"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                required
              />
              <Input
                id="country"
                label="Country of Residence"
                placeholder="e.g. Kenya, Nigeria, Ghana, Senegal"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                required
              />
              <Input
                id="city"
                label="City / Town"
                placeholder="e.g. Nairobi"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
              <Input
                id="age"
                type="number"
                min={15}
                max={30}
                step={1}
                label="Age (strictly 30 and under)"
                placeholder="Enter age (max 30)"
                value={ageRaw}
                onChange={(e) => setAgeRaw(e.target.value)}
                error={
                  isAgeOverLimit
                    ? "Cohort V is restricted to young Africans aged 30 and under."
                    : isAgeUnderMin
                      ? "Please enter an age between 15 and 30."
                      : undefined
                }
                required
              />
            </div>

            {/* Purely English Gate */}
            <div className="space-y-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                Cohort V is conducted purely in English. Can you speak,
                understand (hear), and communicate comfortably in English?{" "}
                <span className="text-[#DC2626]">*</span>
              </p>
              <div className="flex flex-wrap gap-3">
                {(["Yes", "No"] as const).map((option) => (
                  <label
                    key={option}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2.5 text-[14px] font-medium transition-colors ${
                      englishProficiency === option
                        ? "border-[#012722] bg-[#012722] text-[#D5FF7B]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="englishProficiency"
                      value={option}
                      checked={englishProficiency === option}
                      onChange={() => setEnglishProficiency(option)}
                      className="sr-only"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
              {isEnglishBlocked ? (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]"
                >
                  The medium of instruction for LeadGreen Fellowship Cohort V is
                  strictly English. Applicants must be able to speak,
                  understand, and communicate comfortably in English to proceed.
                </div>
              ) : null}
            </div>

            <Select
              id="referralSource"
              label="How did you hear about LeadGreen Fellowship?"
              value={referralSource}
              onChange={(e) => setReferralSource(e.target.value)}
              required
            >
              <option value="">Select an option</option>
              <option value="LinkedIn">LinkedIn</option>
              <option value="WhatsApp Community">WhatsApp Community</option>
              <option value="Instagram / X">Instagram / X</option>
              <option value="LeadGreen Alumni Referral">
                LeadGreen Alumni Referral
              </option>
              <option value="University / Youth Network">
                University / Youth Network
              </option>
              <option value="Partner Organization">Partner Organization</option>
            </Select>

            <div className="flex justify-end border-t border-[var(--border-subtle)] pt-6">
              <Button
                type="button"
                onClick={handleNext}
                disabled={isAgeOverLimit || isEnglishBlocked}
                pill
              >
                Save &amp; Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ) : null}

        {/* STAGE 2 */}
        {stage === 2 ? (
          <Card padding="lg" className="space-y-6">
            <div className="space-y-2">
              <h2 className="type-h2 text-[var(--text-primary)]">
                Background &amp; Climate Action Readiness
              </h2>
              <p className="text-[14px] text-[var(--text-secondary)]">
                Tell us about your current work, focus areas, and practical
                climate leadership goals.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                id="currentStatus"
                label="Current Status"
                value={currentStatus}
                onChange={(e) => setCurrentStatus(e.target.value)}
                required
              >
                <option value="">Select current status</option>
                <option value="Undergraduate Student">
                  Undergraduate Student
                </option>
                <option value="Postgraduate Student">
                  Postgraduate Student
                </option>
                <option value="Early-Career Professional">
                  Early-Career Professional
                </option>
                <option value="Community Organizer / NGO">
                  Community Organizer / NGO
                </option>
                <option value="Entrepreneur / Founder">
                  Entrepreneur / Founder
                </option>
                <option value="Other">Other</option>
              </Select>

              <Input
                id="fieldOfStudy"
                label="Field of Study or Professional Focus"
                placeholder="e.g. Environmental Science, Engineering, Policy"
                value={fieldOfStudy}
                onChange={(e) => setFieldOfStudy(e.target.value)}
                required
              />
            </div>

            <fieldset className="space-y-3">
              <legend className="text-[13px] font-semibold text-[var(--text-primary)]">
                Environmental Areas You Want to Work On{" "}
                <span className="text-[#DC2626]">*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {ENVIRONMENTAL_AREAS.map((area) => {
                  const active = selectedInterests.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleInterest(area)}
                      className={`rounded-full border px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[#012722] bg-[#012722] text-[#D5FF7B]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <Textarea
              id="actionPlan30Days"
              label="What practical local climate action could you initiate within 30 days in your community?"
              placeholder="Describe the environmental issue, the concrete action, and how you would measure results."
              value={actionPlan30Days}
              onChange={(e) => setActionPlan30Days(e.target.value)}
              required
            />

            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                Would you be interested in leading or coordinating a team
                mission? <span className="text-[#DC2626]">*</span>
              </p>
              <div className="flex gap-3">
                {(["Yes", "No"] as const).map((option) => (
                  <label
                    key={option}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2.5 text-[14px] font-medium ${
                      leadMissionInterest === option
                        ? "border-[#012722] bg-[#012722] text-[#D5FF7B]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="leadMissionInterest"
                      value={option}
                      checked={leadMissionInterest === option}
                      onChange={() => setLeadMissionInterest(option)}
                      className="sr-only"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </div>

            <Textarea
              id="whyCohortV"
              label="Why do you want to join LeadGreen Fellowship Cohort V?"
              placeholder="Share the skills you want to build and the impact you plan to deliver."
              value={whyCohortV}
              onChange={(e) => setWhyCohortV(e.target.value)}
              required
            />

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-6">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStageError(null);
                  setStage(1);
                }}
                pill
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button type="button" onClick={handleNext} pill>
                Continue to Final Step
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ) : null}

        {/* STAGE 3 */}
        {stage === 3 ? (
          <Card padding="lg" className="space-y-6">
            <div className="space-y-2">
              <h2 className="type-h2 text-[var(--text-primary)]">
                Commitment, Required Team Project &amp; Certificate Policy
              </h2>
              <p className="text-[14px] text-[var(--text-secondary)]">
                Confirm your availability for the full 12-week fellowship, team
                mission, and verified certificate policy.
              </p>
            </div>

            <Select
              id="weeklyHours"
              label="How many hours per week can you dedicate to Cohort V?"
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(e.target.value)}
              required
            >
              <option value="">Select weekly commitment</option>
              <option value="3–5 hours per week">3–5 hours per week</option>
              <option value="5–8 hours per week">5–8 hours per week</option>
              <option value="8+ hours per week">8+ hours per week</option>
            </Select>

            <div className="space-y-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                Can you commit consistently across the full 12-week online
                program? <span className="text-[#DC2626]">*</span>
              </p>
              <div className="flex gap-3">
                {(["Yes", "No"] as const).map((option) => (
                  <label
                    key={option}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2.5 text-[14px] font-medium ${
                      commitFullDuration === option
                        ? "border-[#012722] bg-[#012722] text-[#D5FF7B]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="commitFullDuration"
                      value={option}
                      checked={commitFullDuration === option}
                      onChange={() => setCommitFullDuration(option)}
                      className="sr-only"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Required Team Project Question */}
            <div className="space-y-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                Are you available to participate in a team project? You will be
                required to participate in a team project. Are you comfortable
                with participating in a team project?{" "}
                <span className="text-[#DC2626]">*</span>
              </p>
              <div className="flex gap-3">
                {(["Yes", "No"] as const).map((option) => (
                  <label
                    key={option}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2.5 text-[14px] font-medium ${
                      participateMission === option
                        ? "border-[#012722] bg-[#012722] text-[#D5FF7B]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="participateMission"
                      value={option}
                      checked={participateMission === option}
                      onChange={() => setParticipateMission(option)}
                      className="sr-only"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Paid Certificate Acknowledgment */}
            <div className="space-y-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                Certificate Payment Acknowledgment{" "}
                <span className="text-[#DC2626]">*</span>
              </p>
              <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                The 12-week LeadGreen Fellowship core training is 100% free. At
                the end of the cohort, fellows who complete their required team
                project and wish to receive the official verified lifetime
                certificate pay a small verification fee. Do you acknowledge and
                accept this policy?
              </p>
              <div className="flex gap-3 pt-1">
                {(["Yes", "No"] as const).map((option) => (
                  <label
                    key={option}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2.5 text-[14px] font-medium ${
                      certificateFeeAcknowledged === option
                        ? "border-[#012722] bg-[#012722] text-[#D5FF7B]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="certificateFeeAcknowledged"
                      value={option}
                      checked={certificateFeeAcknowledged === option}
                      onChange={() => setCertificateFeeAcknowledged(option)}
                      className="sr-only"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </div>

            <label
              htmlFor="declarationConsent"
              className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-[var(--border-subtle)] p-4 text-[14px] text-[var(--text-primary)]"
            >
              <input
                id="declarationConsent"
                type="checkbox"
                checked={declarationConsent}
                onChange={(e) => setDeclarationConsent(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 rounded-[4px] accent-[#012722]"
              />
              <span>
                I declare that the information submitted is accurate and I agree
                to uphold the LeadGreen Fellowship code of conduct throughout
                Cohort V.
              </span>
            </label>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-6">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStageError(null);
                  setStage(2);
                }}
                pill
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button type="submit" disabled={submitting} pill>
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Submitting Dossier...
                  </>
                ) : (
                  <>
                    Submit Cohort V Application
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </Card>
        ) : null}
      </form>
    </div>
  );
}
