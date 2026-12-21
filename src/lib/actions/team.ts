"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/actions/bookings";

export type AddPersonState = ActionResult | { ok: null };

const personSchema = z.object({
  fullName: z.string().trim().min(2, "Enter their full name.").max(120),
  email: z.email("Enter a valid email address.").transform((e) => e.trim().toLowerCase()),
  role: z.enum(["ADMIN", "FOUNDER", "MEMBER"]),
  startupId: z.uuid().nullable(),
});

/**
 * Give someone access. Creates their sign-in account (no password: they use an
 * email link from /login) and their profile row.
 *  - Founders can only add MEMBERs to their own startup.
 *  - Admins can add founders/members to any startup, or other admins.
 */
export async function addPerson(_prev: AddPersonState, formData: FormData): Promise<AddPersonState> {
  const caller = await getProfile();
  if (!caller?.is_active || caller.role === "MEMBER") return { ok: false, message: "You can't add people." };

  const raw = {
    fullName: formData.get("fullName"),
    email: String(formData.get("email") ?? ""),
    role: caller.role === "FOUNDER" ? "MEMBER" : formData.get("role"),
    startupId: caller.role === "FOUNDER" ? caller.startup_id : (formData.get("startupId") as string) || null,
  };
  const parsed = personSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const p = parsed.data;
  if (p.role === "ADMIN") p.startupId = null;
  else if (!p.startupId) return { ok: false, message: "Choose a startup." };

  const admin = createAdminClient();

  const { data: existingProfile } = await admin.from("users").select("id").eq("email", p.email).maybeSingle();
  if (existingProfile) return { ok: false, message: `${p.email} already has access.` };

  // Find or create the auth account.
  let userId: string | undefined;
  let createdAuthUser = false;
  const created = await admin.auth.admin.createUser({ email: p.email, email_confirm: true });
  if (created.data.user) {
    userId = created.data.user.id;
    createdAuthUser = true;
  } else if (created.error?.code === "email_exists") {
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    userId = data.users.find((u) => u.email === p.email)?.id;
  }
  if (!userId) return { ok: false, message: "Couldn't create the account. Try again." };

  const { error } = await admin.from("users").insert({
    id: userId,
    email: p.email,
    full_name: p.fullName,
    role: p.role,
    startup_id: p.startupId,
  });
  if (error) {
    if (createdAuthUser) await admin.auth.admin.deleteUser(userId); // don't leave orphan accounts
    return { ok: false, message: friendlyError(error) };
  }

  revalidatePath("/", "layout");
  return { ok: true, message: `${p.fullName} can now sign in with ${p.email}.` };
}

/** Turn someone's access off or back on. RLS limits founders to their own members. */
export async function setPersonActive(userId: string, active: boolean): Promise<ActionResult> {
  const caller = await getProfile();
  if (!caller?.is_active || caller.role === "MEMBER") return { ok: false, message: "You can't change access." };
  if (!z.uuid().safeParse(userId).success) return { ok: false, message: "Unknown person." };
  if (userId === caller.id) return { ok: false, message: "You can't turn off your own access." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("users").update({ is_active: active }).eq("id", userId).select("full_name");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "You can only change access for members of your own team." };

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: active ? `${data[0]!.full_name} can sign in again.` : `${data[0]!.full_name} no longer has access.`,
  };
}
