import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Enums, Tables } from "@/types/database.types";

export type Profile = Tables<"users"> & {
  startup: Tables<"startups"> | null;
  organization: Tables<"organizations"> | null;
};

/** Signed-in user's profile row (plus startup), memoised per request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("users")
    .select("*, startup:startups!users_startup_id_fkey(*), organization:organizations(*)")
    .eq("id", userId)
    .maybeSingle();
  return (data as Profile | null) ?? null;
});

export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login?error=no-profile");
  if (!profile.is_active) redirect("/login?error=inactive");
  if (profile.organization && !profile.organization.is_active) redirect("/login?error=org-inactive");
  return profile;
}

export async function requireRole(...roles: Enums<"user_role">[]): Promise<Profile> {
  const profile = await requireProfile();
  if (!roles.includes(profile.role)) redirect("/dashboard");
  return profile;
}

/** An organisation member (not the Commander), with their organisation loaded. */
export type OrgProfile = Profile & { org_id: string; organization: Tables<"organizations"> };

export async function requireOrgRole(...roles: Enums<"user_role">[]): Promise<OrgProfile> {
  const profile = await requireRole(...roles);
  if (!profile.org_id || !profile.organization) redirect("/dashboard");
  return profile as OrgProfile;
}

/** Where a signed-in person lands. */
export function homePath(role: Enums<"user_role">) {
  return role === "SUPER_ADMIN" ? "/commander" : "/dashboard";
}
