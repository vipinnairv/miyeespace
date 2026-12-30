"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { CIN_RE, GSTIN_RE, PAN_RE, TAN_RE, readForm } from "@/lib/form";
import { monthStartIST } from "@/lib/utils";
import type { ActionResult } from "@/lib/actions/bookings";
import type { SaveState } from "@/lib/actions/startups";

async function orgAdmin() {
  const caller = await getProfile();
  return caller?.role === "ADMIN" && caller.is_active && caller.org_id ? caller : null;
}

const fail = (message: string): SaveState => ({ ok: false, message });
const isId = (v: unknown): v is string => z.uuid().safeParse(v).success;

/** Company KYC, billing and contact details. */
export async function saveCompany(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await orgAdmin())) return fail("Admins only.");
  const id = formData.get("id");
  if (!isId(id)) return fail("Unknown startup.");
  const f = readForm(formData);
  const row = {
    legal_name: f.text("legalName", 200),
    alias: f.text("alias", 120),
    tenant_code: f.text("tenantCode", 30),
    pan: f.pattern("pan", PAN_RE, "PAN has 10 characters, like ABCDE1234F."),
    tan: f.pattern("tan", TAN_RE, "TAN has 10 characters, like AHMA12345B."),
    cin: f.pattern("cin", CIN_RE, "CIN has 21 characters, like U72900GJ2021PTC123456.", 30),
    gstin: f.pattern("gstin", GSTIN_RE, "A GSTIN has 15 letters and digits."),
    contact_phone: f.text("contactPhone", 30),
    accounting_poc: f.text("accountingPoc", 120),
    collection_poc: f.text("collectionPoc", 120),
    billing_address: f.text("billingAddress", 500),
    city: f.text("city", 80),
    pincode: f.text("pincode", 10),
    state: f.text("state", 60),
    billing_email: f.emails("billingEmail", "Billing email"),
    cc_emails: f.emails("ccEmails", "CC"),
    bcc_emails: f.emails("bccEmails", "BCC"),
    invoice_terms: f.text("invoiceTerms", 1000),
    poc_name: f.text("pocName", 120),
    poc_email: f.emails("pocEmail", "Contact email"),
    poc_job_title: f.text("pocJobTitle", 80),
    poc_phone: f.text("pocPhone", 30),
    poc_alt_phone: f.text("pocAltPhone", 30),
  };
  if (row.pincode && !/^[1-9][0-9]{5}$/.test(row.pincode)) f.errors.push({ field: "pincode", message: "PIN code has 6 digits." });
  if (row.billing_email?.includes(",")) f.errors.push({ field: "billingEmail", message: "Give one billing email; put others in CC." });
  if (f.errors.length) return fail(f.errors[0]!.message);

  const supabase = await createClient();
  const { error } = await supabase.from("startups").update(row).eq("id", id);
  if (error) return fail(friendlyError(error));
  revalidatePath(`/admin/startups/${id}`);
  return { ok: true, message: "Company details saved." };
}

/** Lease terms. Changing dates, lock-in, notice, rent-free days or the deposit asks for approval again. */
export async function saveLease(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await orgAdmin())) return fail("Admins only.");
  const id = formData.get("id");
  if (!isId(id)) return fail("Unknown startup.");
  const f = readForm(formData);
  const status = f.raw("tenantStatus");
  if (!["ACTIVE", "ON_NOTICE", "EXITED"].includes(status)) return fail("Pick a status.");
  const row = {
    tenant_status: status,
    unit_type: f.text("unitType", 40),
    space_type: f.text("spaceType", 40),
    lock_in_months: f.num("lockInMonths", "Lock-in", { max: 240 }),
    lock_in_end: f.date("lockInEnd", "Lock-in end"),
    notice_days: f.int("noticeDays", "Notice period", { max: 365 }),
    notice_date: f.date("noticeDate", "Date of notice"),
    payment_due_day: f.int("paymentDueDay", "Payment due day", { min: 1, max: 31 }),
    rent_free_days: f.int("rentFreeDays", "Rent-free period", { max: 365 }),
    security_deposit: f.num("securityDeposit", "Security deposit"),
    deposit_months: f.num("depositMonths", "Deposit months", { max: 60 }),
    handover_date: f.date("handoverDate", "Handover date"),
    actual_handover_date: f.date("actualHandoverDate", "Actual handover date"),
    agreement_signed: f.tick("agreementSigned"),
    agreement_registered: f.tick("agreementRegistered"),
    agreement_reg_no: f.text("agreementRegNo", 60),
    agreement_reg_date: f.date("agreementRegDate", "Registration date"),
    stamp_duty: f.num("stampDuty", "Stamp duty"),
    po_number: f.text("poNumber", 60),
    source: f.text("source", 60),
  };
  if (f.errors.length) return fail(f.errors[0]!.message);

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("startups")
    .select("contract_start, lease_approved_at")
    .eq("id", id)
    .maybeSingle();
  if (!before) return fail("Startup not found.");
  // Lock-in end follows the lock-in months when left blank.
  if (!row.lock_in_end && row.lock_in_months) {
    const d = new Date(`${before.contract_start}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + Math.floor(row.lock_in_months));
    d.setUTCDate(d.getUTCDate() - 1);
    row.lock_in_end = d.toISOString().slice(0, 10);
  }
  const { data: after, error } = await supabase.from("startups").update(row).eq("id", id).select("lease_approved_at").single();
  if (error) return fail(friendlyError(error));
  revalidatePath("/", "layout");
  const reset = before.lease_approved_at && !after.lease_approved_at;
  return { ok: true, message: reset ? "Lease saved. The terms changed, so it needs approval again." : "Lease saved." };
}

export async function approveLease(startupId: string): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(startupId)) return { ok: false, message: "Unknown startup." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("startups")
    .update({ lease_approved_at: new Date().toISOString() })
    .eq("id", startupId)
    .select("name");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Startup not found." };
  revalidatePath("/", "layout");
  return { ok: true, message: `${data[0]!.name}: lease approved.` };
}

// ---------------------------------------------------------------------------
// Security deposit schedule
// ---------------------------------------------------------------------------

export async function addDepositEntry(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await orgAdmin())) return fail("Admins only.");
  const startupId = formData.get("startupId");
  if (!isId(startupId)) return fail("Unknown startup.");
  const f = readForm(formData);
  const kind = f.raw("kind") === "REFUND" ? "REFUND" : "COLLECT";
  const dueDate = f.date("dueDate", "Due date");
  const amount = f.num("amount", "Amount", { min: 0.01 });
  const received = f.tick("received");
  const receivedDate = received ? (f.date("receivedDate", "Received on") ?? dueDate) : null;
  const description = f.text("description", 300);
  if (!dueDate) f.errors.push({ field: "dueDate", message: "Pick the due date." });
  if (!amount) f.errors.push({ field: "amount", message: "Enter the amount." });
  if (f.errors.length) return fail(f.errors[0]!.message);
  const supabase = await createClient();
  const { error } = await supabase.from("deposit_entries").insert({
    org_id: "00000000-0000-0000-0000-000000000000", // set from the startup by a trigger
    startup_id: startupId,
    kind,
    due_date: dueDate!,
    amount: amount!,
    received,
    received_date: receivedDate,
    description,
  });
  if (error) return fail(friendlyError(error));
  revalidatePath(`/admin/startups/${startupId}`);
  return { ok: true, message: kind === "REFUND" ? "Refund added." : "Deposit instalment added." };
}

export async function setDepositReceived(id: string, receivedDate: string | null): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(id)) return { ok: false, message: "Unknown entry." };
  if (receivedDate !== null && !z.iso.date().safeParse(receivedDate).success) return { ok: false, message: "Pick a date." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("deposit_entries")
    .update({ received: receivedDate !== null, received_date: receivedDate })
    .eq("id", id)
    .select("startup_id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Entry not found." };
  revalidatePath(`/admin/startups/${data[0]!.startup_id}`);
  return { ok: true, message: receivedDate ? "Marked as received." : "Marked as not received." };
}

export async function deleteDepositEntry(id: string): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(id)) return { ok: false, message: "Unknown entry." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("deposit_entries").delete().eq("id", id).select("startup_id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Entry not found." };
  revalidatePath(`/admin/startups/${data[0]!.startup_id}`);
  return { ok: true, message: "Removed." };
}

// ---------------------------------------------------------------------------
// Credit / discount terms
// ---------------------------------------------------------------------------

export async function addCreditTerm(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await orgAdmin())) return fail("Admins only.");
  const startupId = formData.get("startupId");
  if (!isId(startupId)) return fail("Unknown startup.");
  const f = readForm(formData);
  const kind = f.raw("kind");
  if (!["CREDIT", "DISCOUNT_PCT", "FLAT"].includes(kind)) return fail("Pick credits, discount % or flat amount.");
  const appliesTo = kind === "CREDIT" ? "USAGE" : f.raw("appliesTo");
  if (!["USAGE", "RENT", "ALL"].includes(appliesTo)) return fail("Pick what the discount applies to.");
  const start = f.month("startMonth", "Start month");
  const end = f.month("endMonth", "End month");
  const value = f.num("value", kind === "DISCOUNT_PCT" ? "Discount %" : kind === "FLAT" ? "Amount" : "Credits", {
    min: 0.01,
    max: kind === "DISCOUNT_PCT" ? 100 : 1e9,
  });
  const remarks = f.text("remarks", 300);
  if (value === null && !f.errors.length) f.errors.push({ field: "value", message: "Enter the value." });
  if (start && end && end < start) f.errors.push({ field: "endMonth", message: "End month must be on or after the start." });
  if (f.errors.length) return fail(f.errors[0]!.message);

  const supabase = await createClient();
  const { error } = await supabase.from("credit_terms").insert({
    org_id: "00000000-0000-0000-0000-000000000000", // set from the startup by a trigger
    startup_id: startupId,
    kind,
    applies_to: appliesTo,
    start_month: start!,
    end_month: end!,
    value: value!,
    remarks,
  });
  if (error) return fail(friendlyError(error));
  // Credits for the current month go on the ledger now (later months as they start).
  const current = monthStartIST();
  if (kind === "CREDIT" && start! <= current && current <= end!) {
    await supabase.rpc("apply_credit_terms", { p_startup_id: startupId, p_month: current });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Term added." };
}

export async function setCreditTermActive(id: string, active: boolean): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(id)) return { ok: false, message: "Unknown term." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("credit_terms").update({ is_active: active }).eq("id", id).select("startup_id, kind, start_month, end_month");
  if (error) return { ok: false, message: friendlyError(error) };
  const t = data?.[0];
  if (!t) return { ok: false, message: "Term not found." };
  const current = monthStartIST();
  if (active && t.kind === "CREDIT" && t.start_month <= current && current <= t.end_month) {
    await supabase.rpc("apply_credit_terms", { p_startup_id: t.startup_id, p_month: current });
  }
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: active ? "Term switched on." : "Term switched off. Credits already given this month stay.",
  };
}

export async function deleteCreditTerm(id: string): Promise<ActionResult> {
  if (!(await orgAdmin())) return { ok: false, message: "Admins only." };
  if (!isId(id)) return { ok: false, message: "Unknown term." };
  const supabase = await createClient();
  const { count } = await supabase.from("credit_ledger").select("id", { count: "exact", head: true }).eq("credit_term_id", id);
  if (count) return { ok: false, message: "Credits from this term are already on the ledger. Switch it off instead." };
  const { data, error } = await supabase.from("credit_terms").delete().eq("id", id).select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Term not found." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Term removed." };
}

/** Rent escalation on an allotment. */
export async function saveEscalation(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await orgAdmin())) return fail("Admins only.");
  const id = formData.get("allotmentId");
  if (!isId(id)) return fail("Unknown allotment.");
  const f = readForm(formData);
  const pct = f.num("escalationPct", "Escalation %", { max: 100 }) ?? 0;
  const start = f.date("escalationStart", "Escalation start");
  const every = f.int("escalationEvery", "Every", { max: 120 }) ?? 12;
  if (pct > 0 && !start) f.errors.push({ field: "escalationStart", message: "Pick when the escalation starts." });
  if (f.errors.length) return fail(f.errors[0]!.message);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("allotments")
    .update({ escalation_pct: pct, escalation_start: pct > 0 ? start : null, escalation_every_months: every })
    .eq("id", id)
    .select("id");
  if (error) return fail(friendlyError(error));
  if (!data?.length) return fail("Allotment not found.");
  revalidatePath("/", "layout");
  return { ok: true, message: pct > 0 ? "Escalation saved." : "Escalation removed." };
}
