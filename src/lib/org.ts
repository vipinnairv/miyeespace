import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import type { CSSProperties } from "react";
import { createAdminClient } from "@/lib/supabase/admin";

/** Columns safe to show on public pages (login, join form). */
const PUBLIC_COLUMNS =
  "id, name, slug, org_type, logo_url, brand_color, tagline, login_message, address, city, website, contact_email, contact_phone";

export type PublicOrg = {
  id: string;
  name: string;
  slug: string;
  org_type: string;
  logo_url: string | null;
  brand_color: string;
  tagline: string | null;
  login_message: string | null;
  address: string | null;
  city: string | null;
  website: string | null;
  contact_email: string | null;
  contact_phone: string | null;
};

/** An active organisation by its link name, for signed-out visitors. */
export const getPublicOrg = cache(async (slug: string): Promise<PublicOrg | null> => {
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return null;
  const { data } = await createAdminClient()
    .from("organizations")
    .select(PUBLIC_COLUMNS)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  return (data as PublicOrg | null) ?? null;
});

const HEX = /^#[0-9a-fA-F]{6}$/;

/** CSS variables that re-tint primary buttons, links and highlights to the org's colour. */
export function brandStyle(color: string | null | undefined): CSSProperties | undefined {
  if (!color || !HEX.test(color)) return undefined;
  return {
    "--primary": color,
    "--ring": color,
    "--primary-hover": `color-mix(in srgb, ${color} 82%, black)`,
    "--primary-soft": `color-mix(in srgb, ${color} 10%, white)`,
  } as CSSProperties;
}

/** This site's origin (e.g. https://miyeespace.miyeetechlabs.com), for share links. */
export async function getOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https");
  return host ? `${proto}://${host}` : "";
}
