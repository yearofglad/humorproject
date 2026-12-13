import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/create": ["./public/photos/*.webp"] },
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
