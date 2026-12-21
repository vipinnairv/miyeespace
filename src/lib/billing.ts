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
  amount: number | null; // null until a rate is set
};

export type Statement = {
  number: string;
  startup: Tables<"startups">;
  month: string; // YYYY-MM-01
  provisional: boolean; // month not over yet
  rate: number | null; // INR per overage credit
  credits: CreditSnapshot;
  lines: StatementLine[];
  totalOverageCredits: number;
  totalAmount: number | null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function statementNumber(startupId: string, month: string) {
  return `MS-${month.slice(0, 4)}${month.slice(5, 7)}-${startupId.slice(0, 6).toUpperCase()}`;
}

export async function getOverageRate(month: string): Promise<number | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("overage_rate", { p_month: month });
  return data === null || data === undefined ? null : Number(data);
}

function toLine(row: Tables<"v_overage_billable">, rate: number | null): StatementLine {
  const startsAt = row.starts_at ?? "";
  const endsAt = row.ends_at ?? "";
  const overage = Number(row.overage_credits ?? 0);
  return {
    bookingId: row.booking_id ?? "",
    spaceName: row.space_name ?? "",
    startsAt,
    endsAt,
    hours: round2((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 3_600_000),
    creditsUsed: Number(row.credits_used ?? 0),
    overageCredits: overage,
    amount: rate === null ? null : round2(overage * rate),
  };
}

/** One startup's statement for a month. RLS decides whether the caller may see it. */
export async function getStatement(startupId: string, month: string): Promise<Statement | null> {
  const supabase = await createClient();
  const { data: startup } = await supabase.from("startups").select("*").eq("id", startupId).maybeSingle();
  if (!startup) return null;

  const [rate, credits, { data: rows }] = await Promise.all([
    getOverageRate(month),
    getCreditSnapshot(startup, month),
    supabase
      .from("v_overage_billable")
      .select("*")
      .eq("startup_id", startupId)
      .eq("period_month", month)
      .order("starts_at"),
  ]);

  const lines = (rows ?? []).map((r) => toLine(r, rate));
  const totalOverageCredits = round2(lines.reduce((s, l) => s + l.overageCredits, 0));
  return {
    number: statementNumber(startupId, month),
    startup,
    month,
    provisional: month >= monthStartIST(),
    rate,
    credits,
    lines,
    totalOverageCredits,
    totalAmount: rate === null ? null : round2(lines.reduce((s, l) => s + (l.amount ?? 0), 0)),
  };
}

export type MonthBillingRow = {
  startupId: string;
  startupName: string;
  bookings: number;
  overageCredits: number;
  amount: number | null;
};

/** Admin overview: overage per startup for a month, plus the line items (for CSV). */
export async function getMonthBilling(month: string) {
  const supabase = await createClient();
  const [rate, { data: rows }] = await Promise.all([
    getOverageRate(month),
    supabase.from("v_overage_billable").select("*").eq("period_month", month).order("startup_name").order("starts_at"),
  ]);

  const byStartup = new Map<string, MonthBillingRow>();
  const items = (rows ?? []).map((r) => ({ row: r, line: toLine(r, rate) }));
  for (const { row, line } of items) {
    const key = row.startup_id ?? "";
    const entry = byStartup.get(key) ?? {
      startupId: key,
      startupName: row.startup_name ?? "",
      bookings: 0,
      overageCredits: 0,
      amount: rate === null ? null : 0,
    };
    entry.bookings += 1;
    entry.overageCredits = round2(entry.overageCredits + line.overageCredits);
    if (entry.amount !== null) entry.amount = round2(entry.amount + (line.amount ?? 0));
    byStartup.set(key, entry);
  }
  return { rate, startups: [...byStartup.values()], items };
}

export function formatINR(n: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(n);
}
