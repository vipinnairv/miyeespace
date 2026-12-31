import type { MetadataRoute } from "next";
import { COMPANY } from "@/lib/company";

const PAGES = ["/", "/about", "/demo", "/request-access", "/privacy", "/terms", "/data-protection", "/cookies", "/refunds"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: new URL(path, COMPANY.website).href }));
}
