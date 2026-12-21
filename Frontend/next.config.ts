import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: "/index.html",
        destination: "/",
        permanent: true,
      },
      {
        source: "/About.html",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/Fellowspage.html",
        destination: "/fellows",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
