import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyError } from "@/lib/errors";
import { DEMO } from "@/lib/demo/config";
import { DEMO_BLOCKED } from "@/lib/demo/guard";
import type { Enums } from "@/types/database.types";

export type GrantInput = {
  fullName: string;
  email: string;
  role: Enums<"user_role">;
  orgId: string | null;
  startupId: string | null;
  /** Optional first password; without one they sign in with an email link or "Forgot password?". */
  password?: string | null;
};

export type GrantResult = { ok: true; userId: string } | { ok: false; message: string };

/**
 * Give someone access: their sign-in account (optionally with a first
 * password; otherwise they use an email link) plus their profile row. Callers must check permissions first: this
 * uses the service role. Never sends an email itself, so bulk imports don't
 * hit Supabase's email limits; people sign in when they're ready.
 */
export async function grantAccess(p: GrantInput): Promise<GrantResult> {
  const admin = createAdminClient();
  const email = p.email.trim().toLowerCase();
  if (p.orgId) {
    const { data: org } = await admin.from("organizations").select("slug").eq("id", p.orgId).maybeSingle();
    if (org?.slug === DEMO.slug) return { ok: false, message: DEMO_BLOCKED };
  }

  const { data: existing } = await admin.from("users").select("id").eq("email", email).maybeSingle();
  if (existing) return { ok: false, message: `${email} already has access.` };

  let userId: string | undefined;
  let createdAuthUser = false;
  const created = await admin.auth.admin.createUser({ email, email_confirm: true, ...(p.password ? { password: p.password } : {}) });
  if (created.data.user) {
    userId = created.data.user.id;
    createdAuthUser = true;
  } else if (created.error?.code === "email_exists") {
    for (let page = 1; !userId && page <= 20; page++) {
      const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      userId = data.users.find((u) => u.email === email)?.id;
      if (data.users.length < 1000) break;
    }
  }
  if (!userId) return { ok: false, message: `Couldn't create an account for ${email}. Try again.` };
  if (!createdAuthUser && p.password) {
    // A sign-in account already existed (e.g. made in the Supabase dashboard): give it the password typed here.
    const { error: pwError } = await admin.auth.admin.updateUserById(userId, { password: p.password });
    if (pwError) return { ok: false, message: `Couldn't set the password for ${email}. Try a longer one.` };
  }

  const { error } = await admin.from("users").insert({
    id: userId,
    email,
    full_name: p.fullName.trim(),
    role: p.role,
    org_id: p.orgId,
    startup_id: p.startupId,
  });
  if (error) {
    if (createdAuthUser) await admin.auth.admin.deleteUser(userId); // don't leave orphan accounts
    return { ok: false, message: friendlyError(error) };
  }
  return { ok: true, userId };
}
