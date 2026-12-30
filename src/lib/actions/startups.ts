"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/actions/bookings";

export type SaveState = ActionResult | { ok: null };

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const startupSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(2, "Enter the startup's name.").max(120),
    tier: z.enum(["DRAWING_BOARD", "LAUNCHPAD", "LIFTOFF"]),
    monthlyCredits: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : Number(v)))
      .pipe(z.number().min(0, "Credits can't be negative.").max(100000).nullable()),
    contractStart: z.iso.date("Pick a contract start date."),
    contractEnd: z.iso.date("Pick a contract end date."),
    cabinAssigned: z
      .string()
      .transform((v) => v || null)
      .pipe(z.uuid().nullable()),
    creditsAuto: z.boolean(),
    tenantCode: text(30),
    legalName: text(200),
    billingAddress: text(500),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .transform((v) => v || null)
      .pipe(z.string().regex(/^[0-9A-Z]{15}$/, "A GSTIN has 15 letters and digits.").nullable()),
    state: text(60),
    billingEmail: z
      .string()
      .trim()
      .toLowerCase()
      .transform((v) => v || null)
      .pipe(z.email("Enter a valid billing email.").nullable()),
  })
  .refine((v) => v.contractEnd >= v.contractStart, {
    message: "Contract end must be on or after the start.",
    path: ["contractEnd"],
  });

export async function saveStartup(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return { ok: false, message: "Admins only." };
  const orgId = caller.org_id;

  const parsed = startupSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    tier: formData.get("tier"),
    monthlyCredits: String(formData.get("monthlyCredits") ?? ""),
    contractStart: formData.get("contractStart"),
    contractEnd: formData.get("contractEnd"),
    cabinAssigned: String(formData.get("cabinAssigned") ?? ""),
    creditsAuto: formData.get("creditsAuto") === "on",
    tenantCode: String(formData.get("tenantCode") ?? ""),
    legalName: String(formData.get("legalName") ?? ""),
    billingAddress: String(formData.get("billingAddress") ?? ""),
    gstin: String(formData.get("gstin") ?? ""),
    state: String(formData.get("state") ?? ""),
    billingEmail: String(formData.get("billingEmail") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;

  const supabase = await createClient();
  let credits = v.monthlyCredits;
  if (credits === null) {
    const { data } = await supabase.rpc("org_tier_credits", { p_org: orgId, t: v.tier });
    credits = Number(data ?? 0);
  }

  // Billing details are edited on the Company tab once the startup exists.
  const billing = formData.has("legalName")
    ? {
        tenant_code: v.tenantCode,
        legal_name: v.legalName,
        billing_address: v.billingAddress,
        gstin: v.gstin,
        state: v.state,
        billing_email: v.billingEmail,
      }
    : {};
  const row = {
    name: v.name,
    tier: v.tier,
    monthly_credits: credits,
    contract_start: v.contractStart,
    contract_end: v.contractEnd,
    cabin_assigned: v.cabinAssigned,
    credits_auto: v.creditsAuto,
    ...billing,
  };

  if (v.id) {
    const { error } = await supabase.from("startups").update(row).eq("id", v.id);
    if (error) return { ok: false, message: friendlyError(error) };
    revalidatePath("/", "layout");
    return { ok: true, message: "Saved. Credit changes apply from next month's allowance." };
  }

  const { data, error } = await supabase.from("startups").insert({ ...row, org_id: orgId }).select("id").single();
  if (error || !data) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  redirect(`/admin/startups/${data.id}?created=1`);
}
