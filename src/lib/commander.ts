import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Per-organisation counts for the Commander. Uses the service role (the
 * Commander can't read tenant tables through RLS), so call it only from
 * pages behind the SUPER_ADMIN layout guard.
 */
export async function getOrgStats() {
  const admin = createAdminClient();
  const [{ data: startups }, { data: users }, { data: spaces }] = await Promise.all([
    admin.from("startups").select("org_id"),
    admin.from("users").select("org_id, role, is_active"),
    admin.from("spaces").select("org_id").eq("is_active", true),
  ]);
  const stats = new Map<string, { startups: number; people: number; admins: number; spaces: number }>();
  const get = (id: string | null) => {
    if (!id) return null;
    if (!stats.has(id)) stats.set(id, { startups: 0, people: 0, admins: 0, spaces: 0 });
    return stats.get(id)!;
  };
  (startups ?? []).forEach((s) => get(s.org_id) && get(s.org_id)!.startups++);
  (users ?? []).forEach((u) => {
    const s = get(u.org_id);
    if (!s || !u.is_active) return;
    s.people++;
    if (u.role === "ADMIN") s.admins++;
  });
  (spaces ?? []).forEach((s) => get(s.org_id) && get(s.org_id)!.spaces++);
  return stats;
}
