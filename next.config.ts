import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  serverExternalPackages: ["web-push"],
  // VPS-friendly: skip in-build typecheck (saves RAM during `next build`).
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // Large video/PDF uploads through `next start` (default is only 10 MB).
    proxyClientMaxBodySize: "5gb",
    serverActions: {
      bodySizeLimit: "5gb",
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
      },
      {
        protocol: "https",
        hostname: "dummyimage.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
      {
        protocol: "https",
        hostname: "nepatronix.org",
      },
      {
        protocol: "https",
        hostname: "www.nepatronix.org",
      },
    ],
  },
  async headers() {
    const publicPage = {
      key: "Cache-Control",
      value: "public, max-age=0, s-maxage=60, stale-while-revalidate=600",
    }
    const privateShell = {
      key: "Cache-Control",
      value: "private, max-age=30, stale-while-revalidate=120",
    }
    const attendanceShell = {
      key: "Cache-Control",
      value: "private, max-age=15, stale-while-revalidate=60",
    }
    const isProd = process.env.NODE_ENV === "production"
    return [
      ...(isProd
        ? [
            {
              source: "/_next/static/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
            },
          ]
        : [
            {
              source: "/_next/static/:path*",
              headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
            },
          ]),
      {
        source: "/icons/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      { source: "/", headers: [publicPage] },
      { source: "/shop/:path*", headers: [publicPage] },
      { source: "/services/:path*", headers: [publicPage] },
      { source: "/blog/:path*", headers: [publicPage] },
      { source: "/contact", headers: [publicPage] },
      { source: "/teams", headers: [publicPage] },
      { source: "/partners", headers: [publicPage] },
      { source: "/admin/:path*", headers: [privateShell] },
      { source: "/attendance/:path*", headers: [attendanceShell] },
      { source: "/hr/:path*", headers: [attendanceShell] },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
      },
    ]
  },
};

export default nextConfig;
