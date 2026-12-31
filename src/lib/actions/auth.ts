"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { isDemoEmail } from "@/lib/demo/config";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

const DEMO_SIGN_IN = "Sample accounts have no password or email. Open them from “Try the demo”.";
const emailSchema = z.email("Enter a valid email address.");
const safeNext = (raw: unknown) => {
  const next = String(raw ?? "/dashboard");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
};

/** Email + password sign-in. */
export async function signInWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { status: "error", message: email.error.issues[0]?.message };
  const password = String(formData.get("password") ?? "");
  if (!password) return { status: "error", message: "Enter your password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error) {
    if (error.status === 429) return { status: "error", message: "Too many attempts. Wait a minute and try again." };
    return {
      status: "error",
      message: "That email and password don't match. Try again, or use “Forgot password?” to set a new one.",
    };
  }
  redirect(safeNext(formData.get("next")));
}

/** Email a link that signs the person in and takes them to set a new password. */
export async function requestPasswordReset(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  if (isDemoEmail(parsed.data)) return { status: "error", message: DEMO_SIGN_IN };
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/account?reset=1")}`,
  });
  // Don't reveal whether an email is registered.
  if (error?.status === 429) return { status: "error", message: "Too many attempts. Wait a minute and try again." };
  return { status: "sent", email: parsed.data };
}

export type PasswordState = { ok: null } | { ok: boolean; message: string };

/** Set or change the signed-in person's password. */
export async function setPassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const profile = await getProfile();
  if (!profile?.is_active) return { ok: false, message: "Sign in again." };
  if (inDemo(profile)) return { ok: false, message: DEMO_BLOCKED };
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { ok: false, message: "Use at least 8 characters." };
  if (password.length > 72) return { ok: false, message: "Use at most 72 characters." };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { ok: false, message: "That's your current password. Choose a new one." };
    if (error.code === "weak_password") return { ok: false, message: "That password is too easy to guess. Try a longer one." };
    if (error.code === "reauthentication_needed") {
      return { ok: false, message: "For safety, sign out, use “Forgot password?” and set it from the emailed link." };
    }
    return { ok: false, message: error.message || "Couldn't save the password. Try again." };
  }
  return { ok: true, message: "Password saved. Next time, sign in with your email and this password." };
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message };
  if (isDemoEmail(parsed.data)) return { status: "error", message: DEMO_SIGN_IN };

  const next = safeNext(formData.get("next"));
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      shouldCreateUser: false, // invite-only: admins and founders add people
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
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
  if (inDemo(profile)) redirect("/demo");
  redirect(profile?.organization ? `/o/${profile.organization.slug}` : "/login");
}
