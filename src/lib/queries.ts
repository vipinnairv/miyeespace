import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, addMonths, monthStartIST } from "@/lib/utils";
import type { Tables } from "@/types/database.types";

export type CreditSnapshot = {
  month: string;
  allocated: number;
  used: number; // deductions net of refunds
  balance: number;
};

/**
 * This month's free-credit position. Allowances are posted lazily on the
 * month's first booking, so before then we show the tier allowance as pending.
 */
export async function getCreditSnapshot(
  startup: Tables<"startups">,
  month: string = monthStartIST(),
): Promise<CreditSnapshot> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("v_monthly_credit_summary")
    .select("allocated, deducted, refunded, balance")
    .eq("startup_id", startup.id)
    .eq("period_month", month)
    .maybeSingle();

  if (data && Number(data.allocated) > 0) {
    return {
      month,
      allocated: Number(data.allocated),
      used: Number(data.deducted) - Number(data.refunded),
      balance: Number(data.balance),
    };
  }
  // Same rule as ensure_monthly_allocation: the contract must overlap the month.
  const monthEnd = addDays(addMonths(month, 1), -1);
  const inContract = month <= startup.contract_end && monthEnd >= startup.contract_start;
  const allocated = inContract ? Number(startup.monthly_credits) : 0;
  return { month, allocated, used: 0, balance: allocated };
}

export async function getPendingApprovalCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("status", "PENDING_APPROVAL");
  return count ?? 0;
}
