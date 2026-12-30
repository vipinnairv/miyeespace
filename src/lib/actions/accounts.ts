"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { readForm } from "@/lib/form";
import { round2 } from "@/lib/billing";
import { draftRow, type InvoiceLine } from "@/lib/invoices";
import { addDays, formatMonth } from "@/lib/utils";
import type { ActionResult } from "@/lib/actions/bookings";
import type { SaveState } from "@/lib/actions/startups";

async function orgAdmin() {
  const caller = await getProfile();
  return caller?.role === "ADMIN" && caller.is_active && caller.organization && caller.org_id ? caller : null;
}
const isId = (v: unknown): v is string => z.uuid().safeParse(v).success;
const fail = (message: string): SaveState => ({ ok: false, message });
const NIL = "00000000-0000-0000-0000-000000000000"; // org_id is set from the startup by a trigger

// ---------------------------------------------------------------------------
// Consumption
// ---------------------------------------------------------------------------

/** Bring the month's bookings beyond free credits into consumption. */
export async function pushBookingsToConsumption(month: string): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { ok: false, message: "Pick a month." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sync_booking_consumptions", { p_month: `${month}-01` });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/admin/consumption");
  return { ok: true, message: `${data ?? 0} booking charge${data === 1 ? "" : "s"} in ${formatMonth(`${month}-01`)}.` };
}

export async function addConsumption(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const startupId = formData.get("startupId");
  if (!isId(startupId)) return fail("Choose a startup.");
  const f = readForm(formData);
  const month = f.month("month", "Month");
  const head = f.text("revenueHead", 80) ?? "Other charges";
  const description = f.text("description", 300);
  const quantity = f.num("quantity", "Quantity", { max: 1e6 }) ?? 1;
  const unitPrice = f.num("unitPrice", "Price", { max: 1e9 });
  if (!description) f.errors.push({ field: "description", message: "Describe the charge." });
  if (unitPrice === null) f.errors.push({ field: "unitPrice", message: "Enter the price." });
  if (f.errors.length) return fail(f.errors[0]!.message);
  const supabase = await createClient();
  const { error } = await supabase.from("consumptions").insert({
    org_id: NIL,
    startup_id: startupId,
    month: month!,
    revenue_head: head,
    description: description!,
    quantity,
    unit_price: unitPrice!,
    amount: round2(quantity * unitPrice!),
    source: "MANUAL",
    created_by: caller.id,
  });
  if (error) return fail(friendlyError(error));
  revalidatePath("/admin/consumption");
  return { ok: true, message: "Charge added. It goes on the month's consumption invoice." };
}

export async function setConsumptionChargeable(id: string, chargeable: boolean): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(id)) return { ok: false, message: "Unknown charge." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("consumptions").update({ chargeable }).eq("id", id).select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Charge not found." };
  revalidatePath("/admin/consumption");
  return { ok: true, message: chargeable ? "Will be charged." : "Won't be charged." };
}

export async function deleteConsumption(id: string): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(id)) return { ok: false, message: "Unknown charge." };
  const supabase = await createClient();
  const { data: row } = await supabase.from("consumptions").select("source").eq("id", id).maybeSingle();
  if (row?.source === "BOOKING") return { ok: false, message: "Booking charges follow the booking. Mark it not chargeable instead." };
  const { data, error } = await supabase.from("consumptions").delete().eq("id", id).select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Charge not found." };
  revalidatePath("/admin/consumption");
  return { ok: true, message: "Charge removed." };
}

// ---------------------------------------------------------------------------
// Manual invoices, credit notes and debit notes
// ---------------------------------------------------------------------------

function readLines(formData: FormData): InvoiceLine[] | string {
  const desc = formData.getAll("lineDescription").map((v) => String(v).trim());
  const qty = formData.getAll("lineQuantity").map((v) => String(v).trim());
  const rate = formData.getAll("lineRate").map((v) => String(v).trim());
  const lines: InvoiceLine[] = [];
  for (let i = 0; i < desc.length; i++) {
    if (!desc[i] && !rate[i]) continue;
    const q = qty[i] ? Number(qty[i]) : 1;
    const r = Number(rate[i]);
    if (!desc[i]) return `Line ${i + 1}: describe it.`;
    if (desc[i]!.length > 300) return `Line ${i + 1}: keep the description under 300 characters.`;
    if (!Number.isFinite(q) || q <= 0) return `Line ${i + 1}: quantity must be more than 0.`;
    if (!Number.isFinite(r) || r <= 0) return `Line ${i + 1}: enter the rate.`;
    lines.push({ description: desc[i]!, quantity: q, rate: r, amount: round2(q * r) });
  }
  if (!lines.length) return "Add at least one line.";
  if (lines.length > 20) return "Up to 20 lines.";
  return lines;
}

export async function createManualInvoice(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const startupId = formData.get("startupId");
  if (!isId(startupId)) return fail("Choose a startup.");
  const f = readForm(formData);
  const invoiceDate = f.date("invoiceDate", "Invoice date");
  const month = f.month("month", "Service month");
  const notes = f.text("notes", 500);
  if (!invoiceDate) f.errors.push({ field: "invoiceDate", message: "Pick the invoice date." });
  if (f.errors.length) return fail(f.errors[0]!.message);
  const lines = readLines(formData);
  if (typeof lines === "string") return fail(lines);

  const supabase = await createClient();
  const { data: startup } = await supabase.from("startups").select("*").eq("id", startupId).maybeSingle();
  if (!startup) return fail("Startup not found.");
  const row = draftRow(
    { org: caller.organization!, month: month!, invoiceDate: invoiceDate!, createdBy: caller.id },
    startup,
    "MANUAL",
    lines,
  );
  const { error } = await supabase.from("invoices").insert({ ...row, notes });
  if (error) return fail(friendlyError(error));
  revalidatePath("/admin/invoices");
  return { ok: true, message: `Draft manual invoice for ${startup.name}. Issue it from the list.` };
}

/** A credit note (reduces) or debit note (adds to) an issued invoice. */
export async function createNote(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const refId = formData.get("refInvoiceId");
  if (!isId(refId)) return fail("Choose the invoice.");
  const type = formData.get("type") === "DEBIT_NOTE" ? "DEBIT_NOTE" : "CREDIT_NOTE";
  const f = readForm(formData);
  const noteDate = f.date("noteDate", "Date");
  const reason = f.text("reason", 300);
  if (!noteDate) f.errors.push({ field: "noteDate", message: "Pick the date." });
  if (!reason) f.errors.push({ field: "reason", message: "Give the reason; it prints on the note." });
  if (f.errors.length) return fail(f.errors[0]!.message);
  const lines = readLines(formData);
  if (typeof lines === "string") return fail(lines);

  const supabase = await createClient();
  const { data: ref } = await supabase.from("invoices").select("*").eq("id", refId).maybeSingle();
  if (!ref || ref.status !== "ISSUED") return fail("Notes are raised against an issued invoice.");
  if (ref.invoice_type === "CREDIT_NOTE" || ref.invoice_type === "DEBIT_NOTE") return fail("Raise the note against the original invoice.");
  if (noteDate! < ref.invoice_date) return fail("The note can't be dated before the invoice.");
  const { data: startup } = await supabase.from("startups").select("*").eq("id", ref.startup_id).maybeSingle();
  if (!startup) return fail("Startup not found.");

  const row = draftRow(
    { org: caller.organization!, month: ref.service_month, invoiceDate: noteDate!, createdBy: caller.id },
    { ...startup, state: ref.place_of_supply ?? startup.state },
    type,
    lines,
  );
  if (type === "CREDIT_NOTE") {
    const { data: bal } = await supabase.from("v_invoice_balances").select("total, credited").eq("invoice_id", refId).maybeSingle();
    const room = round2(Number(bal?.total ?? ref.total) - Number(bal?.credited ?? 0));
    if (Number(row.total) > room) return fail(`A credit note can be at most ₹${room.toLocaleString("en-IN")} for this invoice.`);
  }
  const { error } = await supabase.from("invoices").insert({
    ...row,
    // Keep the original's bill-to details.
    bill_to_name: ref.bill_to_name,
    bill_to_address: ref.bill_to_address,
    bill_to_gstin: ref.bill_to_gstin,
    tenant_code: ref.tenant_code,
    due_date: type === "DEBIT_NOTE" ? addDays(noteDate!, caller.organization!.payment_terms_days) : noteDate!,
    ref_invoice_id: refId,
    notes: `${reason} (against ${ref.invoice_no})`,
  });
  if (error) return fail(friendlyError(error));
  revalidatePath("/admin/invoices");
  return { ok: true, message: `Draft ${type === "CREDIT_NOTE" ? "credit" : "debit"} note against ${ref.invoice_no}. Issue it to number it.` };
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

const MODES = ["NEFT", "RTGS", "IMPS", "UPI", "CHEQUE", "CASH", "OTHER"] as const;

export async function recordPayment(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const startupId = formData.get("startupId");
  if (!isId(startupId)) return fail("Choose a startup.");
  const invoiceRaw = formData.get("invoiceId");
  const invoiceId = isId(invoiceRaw) ? invoiceRaw : null;
  const f = readForm(formData);
  const receivedOn = f.date("receivedOn", "Received on");
  const amount = f.num("amount", "Amount", { max: 1e10 }) ?? 0;
  const tds = f.num("tds", "TDS", { max: 1e10 }) ?? 0;
  const mode = f.raw("mode") || "NEFT";
  const reference = f.text("reference", 100);
  const note = f.text("note", 300);
  if (!receivedOn) f.errors.push({ field: "receivedOn", message: "Pick the date received." });
  if (amount + tds <= 0) f.errors.push({ field: "amount", message: "Enter the amount received (and TDS, if any)." });
  if (!(MODES as readonly string[]).includes(mode)) f.errors.push({ field: "mode", message: "Pick the payment mode." });
  if (f.errors.length) return fail(f.errors[0]!.message);

  const supabase = await createClient();
  if (invoiceId) {
    const { data: bal } = await supabase.from("v_invoice_balances").select("balance").eq("invoice_id", invoiceId).maybeSingle();
    if (bal && round2(amount + tds) > round2(Number(bal.balance)) + 0.5) {
      return fail(`That is more than the ₹${Number(bal.balance).toLocaleString("en-IN")} still due on the invoice. Leave the invoice blank to record an advance.`);
    }
  }
  const { error } = await supabase.from("payments").insert({
    org_id: NIL,
    startup_id: startupId,
    invoice_id: invoiceId,
    received_on: receivedOn!,
    amount,
    tds_amount: tds,
    mode,
    reference,
    note,
    created_by: caller.id,
  });
  if (error) return fail(friendlyError(error));
  revalidatePath("/", "layout");
  return { ok: true, message: "Payment recorded." };
}

export async function deletePayment(id: string): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(id)) return { ok: false, message: "Unknown payment." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("payments").delete().eq("id", id).select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Payment not found." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Payment removed." };
}
