"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth/session";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

const emailSchema = z.email("Enter a valid email address.");

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };

  const next = String(formData.get("next") ?? "/dashboard");
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      shouldCreateUser: false, // invite-only: admins and founders add people
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next.startsWith("/") ? next : "/dashboard")}`,
    },
  });

  if (error) {
    // Don't reveal whether an email is registered.
    if (error.status === 429) return { status: "error", message: "Too many attempts. Wait a minute and try again." };
  }
  return { status: "sent", email: parsed.data };
}

/** Signs out and returns people to their organisation's own login page. */
export async function signOut() {
  const supabase = await createClient();
  const profile = await getProfile();
  await supabase.auth.signOut();
  redirect(profile?.organization ? `/o/${profile.organization.slug}` : "/login");
}
