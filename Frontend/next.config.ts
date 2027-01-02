import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async headers() {
    // Private / transactional portals: keep out of Google Search and all search engines.
    // NOTE: Intentionally NOT blocked in robots.txt — crawlers must be able to fetch
    // these pages to see the noindex directive, otherwise they stay indexed.
    const noindexHeaders = [
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
    ];
    return [
      {
        source: "/project-submission",
        headers: noindexHeaders,
      },
      {
        source: "/ProjectSubmission.html",
        headers: noindexHeaders,
      },
      {
        source: "/_portals/ProjectSubmission.html",
        headers: noindexHeaders,
      },
      {
        source: "/certificates",
        headers: noindexHeaders,
      },
      {
        source: "/certificate-studio",
        headers: noindexHeaders,
      },
      {
        source: "/CertificatePortal.html",
        headers: noindexHeaders,
      },
      {
        source: "/_portals/CertificatePortal.html",
        headers: noindexHeaders,
      },
      {
        source: "/application-received",
        headers: noindexHeaders,
      },
      {
        source: "/AppicationReceived.html",
        headers: noindexHeaders,
      },
      {
        source: "/_portals/AppicationReceived.html",
        headers: noindexHeaders,
      },
    ];
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/About.html", destination: "/about", permanent: true },
      { source: "/Fellowspage.html", destination: "/fellows", permanent: true },
      { source: "/Apply.html", destination: "/apply", permanent: true },
      {
        source: "/AppicationReceived.html",
        destination: "/application-received",
        permanent: true,
      },
      {
        source: "/CertificatePortal.html",
        destination: "/certificates",
        permanent: true,
      },
      {
        source: "/certificate-studio",
        destination: "/certificates",
        permanent: true,
      },
      {
        source: "/CertificateSuccess.html",
        destination: "/certificate-success",
        permanent: true,
      },
      {
        source: "/CertificatePayment.html",
        destination: "/certificate-payment",
        permanent: true,
      },
      {
        source: "/ProjectSubmission.html",
        destination: "/project-submission",
        permanent: true,
      },
      {
        source: "/ScholarshipAccelerator.html",
        destination: "/scholarship-accelerator",
        permanent: true,
      },
      {
        source: "/ScholarshipAcceleratorSuccess.html",
        destination: "/scholarship-accelerator-success",
        permanent: true,
      },
      { source: "/Contact.html", destination: "/contact", permanent: true },
      { source: "/Thankyou.html", destination: "/thank-you", permanent: true },
      { source: "/courses", destination: "/futuretech", permanent: true },
      { source: "/FutureTech.html", destination: "/futuretech", permanent: true },
      { source: "/futuretech.html", destination: "/futuretech", permanent: true },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/_portals/index.html" },
        { source: "/about", destination: "/_portals/About.html" },
        { source: "/fellows", destination: "/_portals/Fellowspage.html" },
        { source: "/apply", destination: "/_portals/Apply.html" },
        {
          source: "/application-received",
          destination: "/_portals/AppicationReceived.html",
        },
        {
          source: "/certificates",
          destination: "/_portals/CertificatePortal.html",
        },
        {
          source: "/certificate-success",
          destination: "/_portals/CertificateSuccess.html",
        },
        {
          source: "/certificate-payment",
          destination: "/_portals/CertificatePayment.html",
        },
        {
          source: "/project-submission",
          destination: "/_portals/ProjectSubmission.html",
        },
        {
          source: "/scholarship-accelerator",
          destination: "/_portals/ScholarshipAccelerator.html",
        },
        {
          source: "/scholarship-accelerator-success",
          destination: "/_portals/ScholarshipAcceleratorSuccess.html",
        },
        { source: "/contact", destination: "/_portals/Contact.html" },
        { source: "/thank-you", destination: "/_portals/Thankyou.html" },
        { source: "/futuretech", destination: "/_portals/FutureTech.html" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
