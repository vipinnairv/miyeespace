"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { CAPACITY_RULE, CATEGORY_LABEL, LONG_TERM_CATEGORIES } from "@/lib/domain";
import type { SaveState } from "@/lib/actions/startups";

const categories = Object.keys(CATEGORY_LABEL) as [keyof typeof CATEGORY_LABEL, ...(keyof typeof CATEGORY_LABEL)[]];

const spaceSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(2, "Enter a name.").max(120),
    category: z.enum(categories),
    capacity: z.coerce.number().int("Seats must be a whole number.").min(1, "At least one seat."),
    hourlyCreditCost: z.coerce.number().min(0, "Cost can't be negative.").max(1000),
    requiresApproval: z.boolean(),
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const rule = CAPACITY_RULE[v.category];
    if (rule && (v.capacity < rule.min || v.capacity > rule.max)) {
      ctx.addIssue({
        code: "custom",
        path: ["capacity"],
        message: `${CATEGORY_LABEL[v.category]}s take ${rule.min}–${rule.max} seats.`,
      });
    }
  });

export async function saveSpace(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return { ok: false, message: "Admins only." };

  const parsed = spaceSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    category: formData.get("category"),
    capacity: formData.get("capacity"),
    hourlyCreditCost: formData.get("hourlyCreditCost") || 0,
    requiresApproval: formData.get("requiresApproval") === "on",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  const longTerm = LONG_TERM_CATEGORIES.includes(v.category);

  const row = {
    name: v.name,
    capacity: v.capacity,
    // Long-term spaces are allocated, never booked by the hour.
    hourly_credit_cost: longTerm ? 0 : v.hourlyCreditCost,
    requires_approval: longTerm ? false : v.requiresApproval,
    is_active: v.isActive,
  };

  const supabase = await createClient();
  if (v.id) {
    // Category is fixed after creation so existing bookings and allocations stay valid.
    const { error } = await supabase.from("spaces").update(row).eq("id", v.id);
    if (error) return { ok: false, message: friendlyError(error) };
    revalidatePath("/", "layout");
    return { ok: true, message: "Space saved." };
  }

  const { error } = await supabase.from("spaces").insert({ ...row, category: v.category, org_id: caller.org_id });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  redirect("/admin/spaces");
}
