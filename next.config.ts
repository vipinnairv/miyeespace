import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: false,
  // Organisation logos (up to 1 MB) are uploaded through a server action.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings and .dev.vars locally.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
