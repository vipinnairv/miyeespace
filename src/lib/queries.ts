import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { addDays, addMonths, monthStartIST } from "@/lib/utils";
import type { Enums, Tables } from "@/types/database.types";

export type CreditSnapshot = {
  month: string;
  allocated: number;
  used: number; // deductions net of refunds
  balance: number;
};

/**
 * This month's free-credit position. Allowances are posted lazily on the
 * month's first booking, so before then we show what will be allocated.
 */
export const getCreditSnapshot = (startup: Tables<"startups">, month: string = monthStartIST()): Promise<CreditSnapshot> => loadSnapshot(startup, month);

// Asked for by both the header and the page: one answer per request.
const loadSnapshot = cache(async (startup: Tables<"startups">, month: string): Promise<CreditSnapshot> => {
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
  let allocated = 0;
  if (inContract) {
    // Same rule as the database: seats allotted that month, else the fallback.
    const { data: credits } = await supabase.rpc("startup_month_credits", { p_startup_id: startup.id, p_month: month });
    allocated = Number(credits ?? startup.monthly_credits);
  }
  return { month, allocated, used: 0, balance: allocated };
});

export const getPendingApprovalCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { count } = await supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("status", "PENDING_APPROVAL");
  return count ?? 0;
});

/** The organisation's default monthly credits for each tier. */
export function getTierDefaults(org: Tables<"organizations">): Record<Enums<"incubation_tier">, number> {
  return {
    DRAWING_BOARD: Number(org.credits_drawing_board),
    LAUNCHPAD: Number(org.credits_launchpad),
    LIFTOFF: Number(org.credits_liftoff),
  };
}

export async function getPendingJoinCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("join_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "PENDING");
  return count ?? 0;
}

export async function getNewEnquiryCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "NEW");
  return count ?? 0;
}

/** Long-term spaces (workstations, cubicles, cabins) not allocated to another startup. */
export async function getAvailableCabins(forStartupId?: string) {
  const supabase = await createClient();
  const [{ data: spaces }, { data: taken }] = await Promise.all([
    supabase.from("spaces").select("id, name, capacity").eq("is_bookable", false).eq("is_active", true).order("name"),
    supabase.from("startups").select("id, cabin_assigned").not("cabin_assigned", "is", null),
  ]);
  const takenByOthers = new Set((taken ?? []).filter((s) => s.id !== forStartupId).map((s) => s.cabin_assigned));
  return (spaces ?? []).filter((s) => !takenByOthers.has(s.id));
}

export function contractStatus(s: { contract_start: string; contract_end: string }, today: string) {
  if (today < s.contract_start) return "upcoming" as const;
  if (today > s.contract_end) return "ended" as const;
  return "active" as const;
}
