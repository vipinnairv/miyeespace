import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/auth/session";

/** Which setup steps are already done, worked out from the organisation's own data. Manual steps are absent. */
export async function getAdminSetup(profile: Profile): Promise<Record<string, boolean>> {
  const org = profile.organization;
  if (!org) return {};
  const supabase = await createClient();
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
  const head = { count: "exact" as const, head: true };
  const [properties, renamed, plans, { data: spaceRows }, floors, startups, missingBilling, allotments, team, invoices] = await Promise.all([
    count(supabase.from("properties").select("id", head)),
    count(supabase.from("properties").select("id", head).not("name", "ilike", "main campus")),
    count(supabase.from("seat_plans").select("id", head)),
    supabase.from("spaces").select("created_at, updated_at").limit(200),
    count(supabase.from("floors").select("id", head).not("plan_url", "is", null)),
    count(supabase.from("startups").select("id", head)),
    count(supabase.from("startups").select("id", head).or("legal_name.is.null,billing_address.is.null")),
    count(supabase.from("allotments").select("id", head)),
    count(supabase.from("users").select("id", head).in("role", ["ADMIN", "STAFF"]).eq("is_active", true)),
    count(supabase.from("invoices").select("id", head)),
  ]);
  return {
    details: !!(org.address && org.state && org.gstin),
    // Every organisation starts with the default blue, so only a logo or a changed colour counts
    branding: !!org.logo_url || org.brand_color.toLowerCase() !== "#0057d9",
    property: properties > 1 || renamed > 0,
    plans: plans > 0,
    // New organisations get starter rooms: done once one is edited or another is added
    rooms: (spaceRows ?? []).some(
      (r) => r.updated_at !== r.created_at || Date.parse(r.created_at) - Date.parse(org.created_at) > 60_000,
    ),
    floors: floors > 0,
    startups: startups > 0,
    billing: startups > 0 && missingBilling === 0,
    allot: allotments > 0,
    team: team > 1,
    invoices: invoices > 0,
  };
}

/** Getting-started checks for a founder or member. */
export async function getStartupSetup(profile: Profile): Promise<Record<string, boolean>> {
  if (!profile.startup_id) return {};
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [bookings, members, files] = await Promise.all([
    supabase.from("bookings").select("id", head).eq("startup_id", profile.startup_id),
    supabase.from("users").select("id", head).eq("startup_id", profile.startup_id).eq("role", "MEMBER"),
    supabase.from("document_files").select("id", head).eq("startup_id", profile.startup_id),
  ]);
  return { book: (bookings.count ?? 0) > 0, team: (members.count ?? 0) > 0, documents: (files.count ?? 0) > 0 };
}
