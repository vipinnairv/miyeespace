import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: false,
  // Logos (1 MB) and room photos (2 MB each) are uploaded through server actions.
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings and .dev.vars locally.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
