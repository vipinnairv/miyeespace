import type { NextConfig } from "next";

// Sent with every page. The site is never shown inside another site's frame.
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  typedRoutes: false,
  // Logos (1 MB) and room photos (2 MB each) are uploaded through server actions.
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings and .dev.vars locally.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
