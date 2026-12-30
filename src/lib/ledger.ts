import "server-only";
import { createClient } from "@/lib/supabase/server";
import { round2 } from "@/lib/billing";
import { INVOICE_TYPE_LABEL, type InvoiceType } from "@/lib/invoices";

export type LedgerEntry = {
  id: string;
  date: string;
  kind: "INVOICE" | "CREDIT_NOTE" | "DEBIT_NOTE" | "PAYMENT";
  label: string;
  reference: string | null;
  debit: number;
  credit: number;
  balance: number;
  invoiceId?: string;
  paymentId?: string;
};

export type OpenInvoice = { id: string; invoiceNo: string; date: string; total: number; balance: number };

/**
 * A startup's account: issued invoices and debit notes add, payments, TDS and
 * credit notes reduce. Oldest first, with a running balance.
 */
export async function loadLedger(startupId: string) {
  const supabase = await createClient();
  const [{ data: invoices }, { data: payments }, { data: balances }] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, invoice_no, invoice_type, invoice_date, total, service_month, notes")
      .eq("startup_id", startupId)
      .eq("status", "ISSUED")
      .order("invoice_date"),
    supabase.from("payments").select("*, invoice:invoices(invoice_no)").eq("startup_id", startupId).order("received_on"),
    supabase.from("v_invoice_balances").select("invoice_id, balance").eq("startup_id", startupId),
  ]);
  const rows: Omit<LedgerEntry, "balance">[] = [];
  for (const i of invoices ?? []) {
    const credit = i.invoice_type === "CREDIT_NOTE";
    rows.push({
      id: `i-${i.id}`,
      date: i.invoice_date,
      kind: credit ? "CREDIT_NOTE" : i.invoice_type === "DEBIT_NOTE" ? "DEBIT_NOTE" : "INVOICE",
      label: INVOICE_TYPE_LABEL[i.invoice_type as InvoiceType],
      reference: i.invoice_no,
      debit: credit ? 0 : Number(i.total),
      credit: credit ? Number(i.total) : 0,
      invoiceId: i.id,
    });
  }
  for (const p of payments ?? []) {
    rows.push({
      id: `p-${p.id}`,
      date: p.received_on,
      kind: "PAYMENT",
      label: `Payment · ${p.mode}${Number(p.tds_amount) ? ` (incl. TDS ₹${Number(p.tds_amount).toLocaleString("en-IN")})` : ""}${
        p.invoice?.invoice_no ? ` · against ${p.invoice.invoice_no}` : " · advance"
      }`,
      reference: p.reference,
      debit: 0,
      credit: Number(p.amount) + Number(p.tds_amount),
      paymentId: p.id,
    });
  }
  // Same day: invoices before payments.
  rows.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "PAYMENT" ? 1 : 0) - (b.kind === "PAYMENT" ? 1 : 0));
  let running = 0;
  const entries: LedgerEntry[] = rows.map((r) => {
    running = round2(running + r.debit - r.credit);
    return { ...r, balance: running };
  });
  const balanceById = new Map((balances ?? []).map((b) => [b.invoice_id, Number(b.balance)]));
  const open: OpenInvoice[] = (invoices ?? [])
    .filter((i) => i.invoice_type !== "CREDIT_NOTE" && (balanceById.get(i.id) ?? 0) > 0.009)
    .map((i) => ({ id: i.id, invoiceNo: i.invoice_no!, date: i.invoice_date, total: Number(i.total), balance: balanceById.get(i.id)! }));
  return {
    entries,
    outstanding: running,
    invoiced: round2(rows.reduce((s, r) => s + r.debit, 0)),
    received: round2(rows.filter((r) => r.kind === "PAYMENT").reduce((s, r) => s + r.credit, 0)),
    open,
  };
}
