import type { MetadataRoute } from "next";
import { COMPANY } from "@/lib/company";

/** Search engines may list the public pages only; everything else needs a sign-in anyway. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/o/", "/login"] },
    sitemap: new URL("/sitemap.xml", COMPANY.website).href,
  };
}
