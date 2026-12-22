import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, addMonths, formatDate, formatTime } from "@/lib/utils";
import { round2 } from "@/lib/billing";
import type { Tables, TablesInsert } from "@/types/database.types";

export type InvoiceType = "CONTRACTED" | "USAGE";
export type InvoiceLine = { description: string; quantity: number; rate: number; amount: number };

export const INVOICE_TYPE_LABEL: Record<InvoiceType, string> = {
  CONTRACTED: "Contracted (seat rent)",
  USAGE: "Meeting room usage",
};
export const INVOICE_STATUS_LABEL: Record<string, string> = { DRAFT: "Draft", ISSUED: "Issued", CANCELLED: "Cancelled" };

/** "2026-12-01" → "Dec - 2026", as in the Amspaces export. */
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

type DraftContext = {
  org: Tables<"organizations">;
  month: string;
  invoiceDate: string;
  createdBy: string;
};

function draftRow(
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
    .select("*, startup:startups(*), plan:seat_plans(name, seats, property:properties(name))")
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
    const unitPrice = Number(a.monthly_price);
    const amount = Math.round(a.quantity * unitPrice * (full ? 1 : days / daysInMonth));
    const where = a.plan.property?.name ? ` · ${a.plan.property.name}` : "";
    const entry = byStartup.get(a.startup_id) ?? { startup: a.startup, lines: [] };
    entry.lines.push({
      description: `${a.plan.name}${where}${full ? "" : ` (${ddmm(from)} – ${ddmm(to)}, ${days} of ${daysInMonth} days)`}`,
      quantity: a.quantity,
      rate: unitPrice,
      amount,
    });
    byStartup.set(a.startup_id, entry);
  }
  return [...byStartup.values()]
    .filter((e) => e.lines.some((l) => l.amount > 0))
    .map((e) => draftRow(ctx, e.startup, "CONTRACTED", e.lines));
}

/** Usage drafts: meeting-room use beyond free credits in the month, one line per booking. */
export async function buildUsageDrafts(ctx: DraftContext): Promise<TablesInsert<"invoices">[]> {
  const supabase = await createClient();
  const [{ data: rows }, { data: startups }] = await Promise.all([
    supabase.from("v_overage_billable").select("*").eq("period_month", ctx.month).order("starts_at"),
    supabase.from("startups").select("*"),
  ]);
  const startupById = new Map((startups ?? []).map((s) => [s.id, s]));
  const byStartup = new Map<string, InvoiceLine[]>();
  for (const r of rows ?? []) {
    if (!r.startup_id || !r.starts_at || !r.ends_at) continue;
    const lines = byStartup.get(r.startup_id) ?? [];
    lines.push({
      description: `${r.space_name} · ${formatDate(r.starts_at)} ${formatTime(r.starts_at)}–${formatTime(r.ends_at)} (credits beyond free allowance)`,
      quantity: Number(r.overage_credits ?? 0),
      rate: Number(r.rate_per_credit ?? 0),
      amount: Number(r.overage_amount ?? 0),
    });
    byStartup.set(r.startup_id, lines);
  }
  return [...byStartup.entries()].flatMap(([id, lines]) => {
    const startup = startupById.get(id);
    return startup && lines.some((l) => l.amount > 0) ? [draftRow(ctx, startup, "USAGE", lines)] : [];
  });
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
