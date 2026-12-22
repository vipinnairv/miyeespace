import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCreditSnapshot, type CreditSnapshot } from "@/lib/queries";
import { monthStartIST } from "@/lib/utils";
import type { Tables } from "@/types/database.types";

export type StatementLine = {
  bookingId: string;
  spaceName: string;
  startsAt: string;
  endsAt: string;
  hours: number;
  creditsUsed: number;
  overageCredits: number;
  rate: number; // ₹ per credit at the space's property when booked
  amount: number;
};

export type Statement = {
  number: string;
  startup: Tables<"startups">;
  month: string; // YYYY-MM-01
  provisional: boolean; // month not over yet
  credits: CreditSnapshot;
  lines: StatementLine[];
  totalOverageCredits: number;
  totalAmount: number;
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function statementNumber(startupId: string, month: string) {
  return `MS-${month.slice(0, 4)}${month.slice(5, 7)}-${startupId.slice(0, 6).toUpperCase()}`;
}

export function toLine(row: Tables<"v_overage_billable">): StatementLine {
  const startsAt = row.starts_at ?? "";
  const endsAt = row.ends_at ?? "";
  return {
    bookingId: row.booking_id ?? "",
    spaceName: row.space_name ?? "",
    startsAt,
    endsAt,
    hours: round2((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 3_600_000),
    creditsUsed: Number(row.credits_used ?? 0),
    overageCredits: Number(row.overage_credits ?? 0),
    rate: Number(row.rate_per_credit ?? 0),
    amount: Number(row.overage_amount ?? 0),
  };
}

/** One startup's statement for a month. RLS decides whether the caller may see it. */
export async function getStatement(startupId: string, month: string): Promise<Statement | null> {
  const supabase = await createClient();
  const { data: startup } = await supabase.from("startups").select("*").eq("id", startupId).maybeSingle();
  if (!startup) return null;

  const [credits, { data: rows }] = await Promise.all([
    getCreditSnapshot(startup, month),
    supabase
      .from("v_overage_billable")
      .select("*")
      .eq("startup_id", startupId)
      .eq("period_month", month)
      .order("starts_at"),
  ]);

  const lines = (rows ?? []).map(toLine);
  return {
    number: statementNumber(startupId, month),
    startup,
    month,
    provisional: month >= monthStartIST(),
    credits,
    lines,
    totalOverageCredits: round2(lines.reduce((s, l) => s + l.overageCredits, 0)),
    totalAmount: round2(lines.reduce((s, l) => s + l.amount, 0)),
  };
}

export type MonthBillingRow = {
  startupId: string;
  startupName: string;
  bookings: number;
  overageCredits: number;
  amount: number;
};

/** Admin overview: use beyond free credits per startup for a month, plus the line items. */
export async function getMonthBilling(month: string) {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("v_overage_billable")
    .select("*")
    .eq("period_month", month)
    .order("startup_name")
    .order("starts_at");

  const byStartup = new Map<string, MonthBillingRow>();
  const items = (rows ?? []).map((r) => ({ row: r, line: toLine(r) }));
  for (const { row, line } of items) {
    const key = row.startup_id ?? "";
    const entry = byStartup.get(key) ?? {
      startupId: key,
      startupName: row.startup_name ?? "",
      bookings: 0,
      overageCredits: 0,
      amount: 0,
    };
    entry.bookings += 1;
    entry.overageCredits = round2(entry.overageCredits + line.overageCredits);
    entry.amount = round2(entry.amount + line.amount);
    byStartup.set(key, entry);
  }
  return { startups: [...byStartup.values()], items };
}

export function formatINR(n: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(n);
}

/** ₹ without paise when whole: 154000 → "₹1,54,000". */
export function formatRupees(n: number): string {
  const whole = Number.isInteger(Math.round(n * 100) / 100);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}
