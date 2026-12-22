"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { grantAccess } from "@/lib/accounts";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/actions/bookings";

export type AddPersonState = ActionResult | { ok: null };

const personSchema = z.object({
  fullName: z.string().trim().min(2, "Enter their full name.").max(120),
  email: z.email("Enter a valid email address.").transform((e) => e.trim().toLowerCase()),
  role: z.enum(["ADMIN", "STAFF", "FOUNDER", "MEMBER"]),
  startupId: z.uuid().nullable(),
  orgId: z.uuid().nullable(),
  password: z
    .string()
    .transform((v) => v || null)
    .pipe(z.string().min(8, "A first password needs at least 8 characters.").max(72).nullable()),
});

/**
 * Give someone access.
 *  - Founders add MEMBERs to their own startup.
 *  - Organisation admins add admins and staff to their organisation, or
 *    founders and members to one of its startups.
 *  - The Commander adds admins to any organisation.
 */
export async function addPerson(_prev: AddPersonState, formData: FormData): Promise<AddPersonState> {
  const caller = await getProfile();
  if (!caller?.is_active || !["FOUNDER", "ADMIN", "SUPER_ADMIN"].includes(caller.role)) {
    return { ok: false, message: "You can't add people." };
  }

  const parsed = personSchema.safeParse({
    fullName: formData.get("fullName"),
    email: String(formData.get("email") ?? ""),
    role: caller.role === "FOUNDER" ? "MEMBER" : caller.role === "SUPER_ADMIN" ? "ADMIN" : formData.get("role"),
    startupId: caller.role === "FOUNDER" ? caller.startup_id : (formData.get("startupId") as string) || null,
    orgId: caller.role === "SUPER_ADMIN" ? (formData.get("orgId") as string) || null : caller.org_id,
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const p = parsed.data;
  if (!p.orgId) return { ok: false, message: "Choose an organisation." };

  if (p.role === "ADMIN" || p.role === "STAFF") {
    p.startupId = null;
  } else {
    if (!p.startupId) return { ok: false, message: "Choose a startup." };
    // The startup must belong to the caller's organisation (RLS hides others).
    const supabase = await createClient();
    const { data: startup } = await supabase.from("startups").select("id").eq("id", p.startupId).maybeSingle();
    if (!startup) return { ok: false, message: "Choose a startup from your organisation." };
  }

  const result = await grantAccess({ ...p, orgId: p.orgId, startupId: p.startupId });
  if (!result.ok) return result;

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: p.password
      ? `${p.fullName} can now sign in with ${p.email} and the password you set. Share it with them privately.`
      : `${p.fullName} can now sign in with ${p.email}.`,
  };
}

/** Turn someone's access off or back on. RLS limits founders to their own members and admins to their organisation. */
export async function setPersonActive(userId: string, active: boolean): Promise<ActionResult> {
  const caller = await getProfile();
  if (!caller?.is_active || !["FOUNDER", "ADMIN"].includes(caller.role)) {
    return { ok: false, message: "You can't change access." };
  }
  if (!z.uuid().safeParse(userId).success) return { ok: false, message: "Unknown person." };
  if (userId === caller.id) return { ok: false, message: "You can't turn off your own access." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("users").update({ is_active: active }).eq("id", userId).select("full_name");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "You can only change access for people in your own team." };

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: active ? `${data[0]!.full_name} can sign in again.` : `${data[0]!.full_name} no longer has access.`,
  };
}
