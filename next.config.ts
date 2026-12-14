import type { NextConfig } from "next";

const storageHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : undefined;
const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/create": ["./public/photos/*.webp"] },
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos", pathname: "/id/**" },
      ...(storageHost ? [{ protocol: "https" as const, hostname: storageHost, pathname: "/storage/v1/object/sign/caption-images/**" }] : []),
    ],
  },
};

export default nextConfig;
