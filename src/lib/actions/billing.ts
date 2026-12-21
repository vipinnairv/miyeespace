"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import type { SaveState } from "@/lib/actions/startups";

const rateSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Pick the month the rate starts."),
  inrPerCredit: z.coerce.number().min(0, "Rate can't be negative.").max(1_000_000),
});

/** Set the INR price of one overage credit from a month onward (re-saving a month updates it). */
export async function setOverageRate(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return { ok: false, message: "Admins only." };

  const parsed = rateSchema.safeParse({ month: formData.get("month"), inrPerCredit: formData.get("inrPerCredit") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };

  const supabase = await createClient();
  const { error } = await supabase.from("billing_rates").upsert(
    {
      org_id: caller.org_id,
      effective_from: `${parsed.data.month}-01`,
      inr_per_credit: parsed.data.inrPerCredit,
      set_by: caller.id,
    },
    { onConflict: "org_id,effective_from" },
  );
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Overage rate saved." };
}
