import type { Metadata } from "next";
import { CertificatePortalClient } from "@/components/CertificatePortalClient";

export const metadata: Metadata = {
  title: "Certificates",
  description:
    "Bilingual (English & French) LeadGreen Fellowship certificate lookup and credential verification portal backed by Firestore.",
};

export default function CertificatesPage() {
  return <CertificatePortalClient />;
}
