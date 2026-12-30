"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/actions/bookings";
import type { SaveState } from "@/lib/actions/startups";

async function orgAdmin() {
  const caller = await getProfile();
  return caller?.role === "ADMIN" && caller.is_active && caller.org_id ? caller : null;
}

const allotmentSchema = z
  .object({
    startupId: z.uuid(),
    seatPlanId: z.uuid("Choose a seat plan."),
    quantity: z.coerce.number().int("Quantity must be a whole number.").min(1, "At least one.").max(1000),
    monthlyPrice: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : Number(v)))
      .pipe(z.number({ error: "Price must be a number." }).min(0, "Price can't be negative.").nullable()),
    startDate: z.iso.date("Pick a start date."),
    endDate: z
      .string()
      .transform((v) => v || null)
      .pipe(z.iso.date().nullable()),
    note: z.string().trim().max(200).transform((v) => v || null),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, { message: "End date must be on or after the start.", path: ["endDate"] });

export async function addAllotment(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  const parsed = allotmentSchema.safeParse({
    startupId: formData.get("startupId"),
    seatPlanId: formData.get("seatPlanId"),
    quantity: formData.get("quantity"),
    monthlyPrice: String(formData.get("monthlyPrice") ?? ""),
    startDate: formData.get("startDate"),
    endDate: String(formData.get("endDate") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: plan } = await supabase.from("seat_plans").select("name, monthly_price").eq("id", v.seatPlanId).maybeSingle();
  if (!plan) return { ok: false, message: "Choose a seat plan from your properties." };

  const seatIds = [...new Set(formData.getAll("seatIds").map(String))];
  if (seatIds.length) {
    if (seatIds.some((id) => !z.uuid().safeParse(id).success)) return { ok: false, message: "Pick seats from the list." };
    const { error } = await supabase.rpc("allot_seats", {
      p_startup_id: v.startupId,
      p_seat_plan_id: v.seatPlanId,
      p_seat_ids: seatIds,
      p_monthly_price: v.monthlyPrice ?? Number(plan.monthly_price),
      p_start: v.startDate,
      p_end: v.endDate ?? undefined,
      p_note: v.note ?? undefined,
    });
    if (error) return { ok: false, message: friendlyError(error) };
    revalidatePath("/", "layout");
    return { ok: true, message: `Allotted ${seatIds.length} × ${plan.name}.` };
  }

  const { error } = await supabase.from("allotments").insert({
    org_id: caller.org_id!, // replaced from the startup by a trigger
    startup_id: v.startupId,
    seat_plan_id: v.seatPlanId,
    quantity: v.quantity,
    monthly_price: v.monthlyPrice ?? Number(plan.monthly_price),
    start_date: v.startDate,
    end_date: v.endDate,
    note: v.note,
  });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: `Allotted ${v.quantity} × ${plan.name}.` };
}

/** End an allotment on a date (the startup moved out), or remove one entered by mistake. */
export async function endAllotment(allotmentId: string, endDate: string | null): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  if (!z.uuid().safeParse(allotmentId).success) return { ok: false, message: "Unknown allotment." };
  const supabase = await createClient();
  if (endDate === null) {
    const { data, error } = await supabase.from("allotments").delete().eq("id", allotmentId).select("id");
    if (error) return { ok: false, message: friendlyError(error) };
    if (!data?.length) return { ok: false, message: "Allotment not found." };
    revalidatePath("/", "layout");
    return { ok: true, message: "Allotment removed." };
  }
  if (!z.iso.date().safeParse(endDate).success) return { ok: false, message: "Pick an end date." };
  const { data, error } = await supabase.from("allotments").update({ end_date: endDate }).eq("id", allotmentId).select("id");
  if (error) return { ok: false, message: error.message.includes("allotments_dates") ? "End date must be on or after the start." : friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Allotment not found." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Allotment end date saved." };
}
