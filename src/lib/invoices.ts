import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, addMonths, formatDate, formatTime } from "@/lib/utils";
import { round2 } from "@/lib/billing";
import type { Tables, TablesInsert } from "@/types/database.types";

export type InvoiceType = "CONTRACTED" | "USAGE" | "MANUAL" | "CREDIT_NOTE" | "DEBIT_NOTE";
export type InvoiceLine = { description: string; quantity: number; rate: number; amount: number };

export const INVOICE_TYPE_LABEL: Record<InvoiceType, string> = {
  CONTRACTED: "Contracted (seat rent)",
  USAGE: "Consumption (rooms & charges)",
  MANUAL: "Manual invoice",
  CREDIT_NOTE: "Credit note",
  DEBIT_NOTE: "Debit note",
};
export const isNote = (t: string) => t === "CREDIT_NOTE" || t === "DEBIT_NOTE";

/** Months from one month start to another (both "YYYY-MM-01"). */
export const monthsBetween = (from: string, to: string) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));

/**
 * Rent after escalation for a month: +pct% at the start month, then again every
 * `every` months (0 = once). Returns the price and how many steps applied.
 */
export function escalatedPrice(base: number, pct: number, start: string | null, every: number, month: string) {
  if (!pct || !start) return { price: base, steps: 0 };
  const startMonth = `${start.slice(0, 7)}-01`;
  if (month < startMonth) return { price: base, steps: 0 };
  const steps = every > 0 ? 1 + Math.floor(monthsBetween(startMonth, month) / every) : 1;
  return { price: round2(base * (1 + pct / 100) ** steps), steps };
}

type Term = { kind: string; applies_to: string; value: number | string; remarks: string | null };

/** Discount lines (negative) for a draft's lines from the startup's discount terms. */
export function discountLines(lines: InvoiceLine[], terms: Term[], head: "RENT" | "USAGE"): InvoiceLine[] {
  let remaining = round2(lines.reduce((s, l) => s + l.amount, 0));
  const out: InvoiceLine[] = [];
  for (const t of terms) {
    if (remaining <= 0) break;
    if (t.applies_to !== head && t.applies_to !== "ALL") continue;
    const value = Number(t.value);
    const label = t.remarks ? ` · ${t.remarks}` : "";
    if (t.kind === "DISCOUNT_PCT") {
      const amount = Math.min(remaining, round2((remaining * value) / 100));
      if (amount > 0) out.push({ description: `Discount ${value}%${label}`, quantity: 1, rate: -amount, amount: -amount });
      remaining = round2(remaining - amount);
    } else if (t.kind === "FLAT") {
      const amount = Math.min(remaining, value);
      if (amount > 0) out.push({ description: `Discount${label}`, quantity: 1, rate: -amount, amount: -amount });
      remaining = round2(remaining - amount);
    }
  }
  return out;
}
export const INVOICE_STATUS_LABEL: Record<string, string> = { DRAFT: "Draft", ISSUED: "Issued", CANCELLED: "Cancelled" };

/** "2026-12-01" → "Dec - 2026", as in common workspace-software exports. */
export const serviceMonthLabel = (month: string) =>
  `${new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(new Date(`${month}T00:00:00Z`))} - ${month.slice(0, 4)}`;

export function readLines(value: unknown): InvoiceLine[] {
  if (!Array.isArray(value)) return [];
  return value.map((l) => ({
    description: String(l?.description ?? ""),
    quantity: Number(l?.quantity ?? 0),
    rate: Number(l?.rate ?? 0),
    amount: Number(l?.amount ?? 0),
  }));
}

const stateKey = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** GST split: same state (or unknown) → CGST + SGST, other states → IGST. 0% → no tax. */
export function taxes(net: number, org: Tables<"organizations">, placeOfSupply: string | null) {
  const rate = Number(org.gst_rate);
  if (rate <= 0) return { cgst: 0, sgst: 0, igst: 0, total: round2(net) };
  const interState = Boolean(org.state && placeOfSupply && stateKey(org.state) !== stateKey(placeOfSupply));
  const cgst = interState ? 0 : round2((net * rate) / 200);
  const sgst = cgst;
  const igst = interState ? round2((net * rate) / 100) : 0;
  return { cgst, sgst, igst, total: round2(net + cgst + sgst + igst) };
}

const ddmm = (d: string) => `${Number(d.slice(8, 10))} ${new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}`;

export type DraftContext = {
  org: Tables<"organizations">;
  month: string;
  invoiceDate: string;
  createdBy: string;
};

export function draftRow(
  ctx: DraftContext,
  startup: Tables<"startups">,
  type: InvoiceType,
  lines: InvoiceLine[],
): TablesInsert<"invoices"> {
  const net = round2(lines.reduce((s, l) => s + l.amount, 0));
  const placeOfSupply = startup.state ?? ctx.org.state;
  const t = taxes(net, ctx.org, placeOfSupply);
  return {
    org_id: ctx.org.id,
    startup_id: startup.id,
    invoice_type: type,
    service_month: ctx.month,
    status: "DRAFT",
    invoice_date: ctx.invoiceDate,
    due_date: addDays(ctx.invoiceDate, ctx.org.payment_terms_days),
    tenant_code: startup.tenant_code,
    bill_to_name: startup.legal_name ?? startup.name,
    bill_to_address: startup.billing_address,
    bill_to_gstin: startup.gstin,
    place_of_supply: placeOfSupply,
    lines,
    net_amount: net,
    cgst: t.cgst,
    sgst: t.sgst,
    igst: t.igst,
    total: t.total,
    created_by: ctx.createdBy,
  };
}

/**
 * Contracted drafts: each startup's seat rent for the month, prorated by day
 * for allotments that start or end inside it.
 */
export async function buildContractedDrafts(ctx: DraftContext): Promise<TablesInsert<"invoices">[]> {
  const supabase = await createClient();
  const monthEnd = addDays(addMonths(ctx.month, 1), -1);
  const daysInMonth = Number(monthEnd.slice(8, 10));
  const { data: rows } = await supabase
    .from("allotments")
    .select("*, startup:startups!allotments_startup_id_fkey(*), plan:seat_plans(name, seats, property:properties(name))")
    .lte("start_date", monthEnd)
    .or(`end_date.is.null,end_date.gte.${ctx.month}`)
    .order("start_date");

  const byStartup = new Map<string, { startup: Tables<"startups">; lines: InvoiceLine[] }>();
  for (const a of rows ?? []) {
    if (!a.startup || !a.plan) continue;
    const from = a.start_date > ctx.month ? a.start_date : ctx.month;
    const to = a.end_date && a.end_date < monthEnd ? a.end_date : monthEnd;
    const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
    const full = days >= daysInMonth;
    const esc = escalatedPrice(
      Number(a.monthly_price),
      Number(a.escalation_pct),
      a.escalation_start,
      a.escalation_every_months,
      ctx.month,
    );
    const unitPrice = esc.price;
    const amount = Math.round(a.quantity * unitPrice * (full ? 1 : days / daysInMonth));
    const where = a.plan.property?.name ? ` · ${a.plan.property.name}` : "";
    const entry = byStartup.get(a.startup_id) ?? { startup: a.startup, lines: [] };
    entry.lines.push({
      description: `${a.plan.name}${where}${full ? "" : ` (${ddmm(from)} – ${ddmm(to)}, ${days} of ${daysInMonth} days)`}${
        esc.steps ? ` · incl. ${Number(a.escalation_pct)}% escalation${esc.steps > 1 ? ` × ${esc.steps}` : ""}` : ""
      }`,
      quantity: a.quantity,
      rate: unitPrice,
      amount,
    });
    byStartup.set(a.startup_id, entry);
  }
  const terms = await activeDiscountTerms(ctx.month);
  return [...byStartup.values()]
    .filter((e) => e.lines.some((l) => l.amount > 0))
    .map((e) => draftRow(ctx, e.startup, "CONTRACTED", [...e.lines, ...discountLines(e.lines, terms.get(e.startup.id) ?? [], "RENT")]));
}

async function activeDiscountTerms(month: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("credit_terms")
    .select("startup_id, kind, applies_to, value, remarks")
    .eq("is_active", true)
    .in("kind", ["DISCOUNT_PCT", "FLAT"])
    .lte("start_month", month)
    .gte("end_month", month)
    .order("kind"); // DISCOUNT_PCT before FLAT
  const byStartup = new Map<string, Term[]>();
  for (const t of data ?? []) byStartup.set(t.startup_id, [...(byStartup.get(t.startup_id) ?? []), t]);
  return byStartup;
}

/**
 * Consumption drafts: the month's chargeable consumption not yet on an issued
 * invoice (bookings beyond free credits are pushed in first), less discounts.
 * Returns the drafts and, per startup, the consumption rows each one covers.
 */
export async function buildUsageDrafts(ctx: DraftContext) {
  const supabase = await createClient();
  await supabase.rpc("sync_booking_consumptions", { p_month: ctx.month });
  const [{ data: rows }, { data: startups }, terms] = await Promise.all([
    supabase
      .from("consumptions")
      .select("id, startup_id, revenue_head, description, quantity, unit_price, amount, invoice:invoices(status)")
      .eq("month", ctx.month)
      .eq("chargeable", true)
      .order("created_at"),
    supabase.from("startups").select("*"),
    activeDiscountTerms(ctx.month),
  ]);
  const startupById = new Map((startups ?? []).map((s) => [s.id, s]));
  const byStartup = new Map<string, { lines: InvoiceLine[]; ids: string[] }>();
  for (const r of rows ?? []) {
    if (r.invoice?.status === "ISSUED") continue;
    const entry = byStartup.get(r.startup_id) ?? { lines: [], ids: [] };
    entry.lines.push({
      description: r.revenue_head === "Meeting Room Bookings" ? r.description : `${r.revenue_head}: ${r.description}`,
      quantity: Number(r.quantity),
      rate: Number(r.unit_price),
      amount: Number(r.amount),
    });
    entry.ids.push(r.id);
    byStartup.set(r.startup_id, entry);
  }
  const drafts: TablesInsert<"invoices">[] = [];
  const covers = new Map<string, string[]>();
  for (const [id, e] of byStartup) {
    const startup = startupById.get(id);
    if (!startup || !e.lines.some((l) => l.amount > 0)) continue;
    drafts.push(draftRow(ctx, startup, "USAGE", [...e.lines, ...discountLines(e.lines, terms.get(id) ?? [], "USAGE")]));
    covers.set(id, e.ids);
  }
  return { drafts, covers };
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r < 20 ? ONES[r]! : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` ${ONES[r % 10]}` : ""}`;
  return [h ? `${ONES[h]} Hundred` : "", rest].filter(Boolean).join(" ");
}
/** 154000.5 → "Rupees One Lakh Fifty Four Thousand and Fifty Paise Only" (Indian numbering). */
export function rupeesInWords(amount: number): string {
  const rupees = Math.floor(Math.round(amount * 100) / 100);
  const paise = Math.round((amount - rupees) * 100);
  const parts: string[] = [];
  let n = rupees;
  const crore = Math.floor(n / 10_000_000);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  n %= 100_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${below1000(crore)} Crore`);
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (n) parts.push(below1000(n));
  const words = parts.join(" ") || "Zero";
  return `Rupees ${words}${paise ? ` and ${below1000(paise)} Paise` : ""} Only`;
}
