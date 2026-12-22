"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { parseBands } from "@/lib/credit-rules";
import type { ActionResult } from "@/lib/actions/bookings";
import type { SaveState } from "@/lib/actions/startups";

async function orgAdmin() {
  const caller = await getProfile();
  return caller?.role === "ADMIN" && caller.is_active && caller.org_id ? caller : null;
}

const money = (label: string) => z.coerce.number({ error: `Enter ${label}.` }).min(0, `${label} can't be negative.`);

const propertySchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Enter the property's name.").max(120),
  address: z.string().trim().max(300).transform((v) => v || null),
  creditValue: money("the credit value").max(100000),
  creditRule: z.enum(["PER_SEAT", "SEAT_BANDS"]),
  creditsPerSeat: z.coerce.number().min(0).max(1000),
  bands: z.string(),
  isActive: z.boolean(),
});

export async function saveProperty(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };

  const parsed = propertySchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    address: String(formData.get("address") ?? ""),
    creditValue: formData.get("creditValue"),
    creditRule: formData.get("creditRule"),
    creditsPerSeat: formData.get("creditsPerSeat") || 0,
    bands: String(formData.get("bands") ?? ""),
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;

  let bands: ReturnType<typeof parseBands> | undefined;
  if (v.creditRule === "SEAT_BANDS") {
    bands = parseBands(v.bands);
    if (typeof bands === "string") return { ok: false, message: bands };
  }

  const row = {
    name: v.name,
    address: v.address,
    credit_value: v.creditValue,
    credit_rule: v.creditRule,
    credits_per_seat: v.creditsPerSeat,
    is_active: v.isActive,
    ...(bands && typeof bands !== "string" ? { credit_bands: bands } : {}),
  };

  const supabase = await createClient();
  if (v.id) {
    const { error } = await supabase.from("properties").update(row).eq("id", v.id);
    if (error) return { ok: false, message: friendlyError(error) };
    revalidatePath("/", "layout");
    return { ok: true, message: "Property saved. Free-credit changes apply from next month's allowance." };
  }
  const { data, error } = await supabase
    .from("properties")
    .insert({ ...row, org_id: caller.org_id! })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  redirect(`/admin/properties/${data.id}`);
}

const planSchema = z.object({
  id: z.uuid().optional(),
  propertyId: z.uuid(),
  name: z.string().trim().min(2, "Enter the plan's name.").max(120),
  seats: z.coerce.number().int("Seats must be a whole number.").min(1, "At least one seat.").max(1000),
  monthlyPrice: money("the monthly price").max(100_000_000),
  unitsTotal: z
    .string()
    .transform((v) => (v.trim() === "" ? null : Number(v)))
    .pipe(z.number().int("Units must be a whole number.").min(0).max(10000).nullable()),
  isActive: z.boolean(),
});

export async function saveSeatPlan(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };

  const parsed = planSchema.safeParse({
    id: formData.get("id") || undefined,
    propertyId: formData.get("propertyId"),
    name: formData.get("name"),
    seats: formData.get("seats"),
    monthlyPrice: formData.get("monthlyPrice"),
    unitsTotal: String(formData.get("unitsTotal") ?? ""),
    isActive: formData.get("id") ? formData.get("isActive") === "on" : true,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  const row = { name: v.name, seats: v.seats, monthly_price: v.monthlyPrice, units_total: v.unitsTotal, is_active: v.isActive };

  const supabase = await createClient();
  const { error } = v.id
    ? await supabase.from("seat_plans").update(row).eq("id", v.id)
    : // org_id is filled in from the property by a trigger
      await supabase.from("seat_plans").insert({ ...row, property_id: v.propertyId, org_id: caller.org_id! });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: v.id ? "Seat plan saved." : `${v.name} added.` };
}

export async function deleteSeatPlan(planId: string): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  if (!z.uuid().safeParse(planId).success) return { ok: false, message: "Unknown plan." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("seat_plans").delete().eq("id", planId).select("id");
  if (error) {
    return {
      ok: false,
      message: error.code === "23503" ? "Startups are allotted this plan. Mark it inactive instead." : friendlyError(error),
    };
  }
  if (!data?.length) return { ok: false, message: "Plan not found." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Seat plan removed." };
}
