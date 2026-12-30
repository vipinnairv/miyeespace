"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { buildContractedDrafts, buildUsageDrafts } from "@/lib/invoices";
import { formatMonth } from "@/lib/utils";
import type { ActionResult } from "@/lib/actions/bookings";
import type { SaveState } from "@/lib/actions/startups";

async function orgAdmin() {
  const caller = await getProfile();
  return caller?.role === "ADMIN" && caller.is_active && caller.organization && caller.org_id ? caller : null;
}

const generateSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Pick a month."),
  type: z.enum(["CONTRACTED", "USAGE"]),
  invoiceDate: z.iso.date("Pick an invoice date."),
});

/**
 * (Re)make draft invoices for a month. Existing drafts of that type and month
 * are replaced; startups that already have an issued invoice are skipped.
 */
export async function generateInvoices(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  const parsed = generateSchema.safeParse({
    month: formData.get("month"),
    type: formData.get("type"),
    invoiceDate: formData.get("invoiceDate"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { type, invoiceDate } = parsed.data;
  const month = `${parsed.data.month}-01`;

  const ctx = { org: caller.organization!, month, invoiceDate, createdBy: caller.id };
  const usage = type === "USAGE" ? await buildUsageDrafts(ctx) : null;
  const drafts = usage ? usage.drafts : await buildContractedDrafts(ctx);

  const supabase = await createClient();
  const { error: delError } = await supabase
    .from("invoices")
    .delete()
    .eq("service_month", month)
    .eq("invoice_type", type)
    .eq("status", "DRAFT");
  if (delError) return { ok: false, message: friendlyError(delError) };

  const { data: issued } = await supabase
    .from("invoices")
    .select("startup_id")
    .eq("service_month", month)
    .eq("invoice_type", type)
    .eq("status", "ISSUED");
  const done = new Set((issued ?? []).map((i) => i.startup_id));
  const fresh = drafts.filter((d) => !done.has(d.startup_id));
  if (fresh.length) {
    const { data: made, error } = await supabase.from("invoices").insert(fresh).select("id, startup_id");
    if (error) return { ok: false, message: friendlyError(error) };
    // Tie each consumption row to the draft it is on.
    for (const inv of usage ? (made ?? []) : []) {
      const ids = usage!.covers.get(inv.startup_id) ?? [];
      if (ids.length) await supabase.from("consumptions").update({ invoice_id: inv.id }).in("id", ids);
    }
  }

  revalidatePath("/admin/invoices");
  const label = type === "CONTRACTED" ? "contracted (seat rent)" : "consumption";
  if (fresh.length === 0) {
    return {
      ok: true,
      message: done.size
        ? `Every ${label} invoice for ${formatMonth(month)} is already issued.`
        : `Nothing to invoice: no ${type === "CONTRACTED" ? "seat allotments" : "chargeable consumption"} in ${formatMonth(month)}.`,
    };
  }
  return {
    ok: true,
    message: `${fresh.length} ${label} draft${fresh.length === 1 ? "" : "s"} ready for ${formatMonth(month)}${
      done.size ? ` (${done.size} already issued, left as they are)` : ""
    }.`,
  };
}

export async function issueInvoices(ids: string[]): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  const valid = ids.filter((id) => z.uuid().safeParse(id).success);
  if (!valid.length) return { ok: false, message: "Choose invoices to issue." };
  const supabase = await createClient();
  // One by one, oldest first, so numbers follow the order on screen.
  let issued = 0;
  for (const id of valid) {
    const { error } = await supabase.rpc("issue_invoice", { p_invoice_id: id });
    if (error) {
      revalidatePath("/admin/invoices");
      return { ok: false, message: `Issued ${issued}; then: ${friendlyError(error)}` };
    }
    issued += 1;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: `Issued ${issued} invoice${issued === 1 ? "" : "s"}.` };
}

/** Delete a draft, or cancel an issued invoice (its number stays used). */
export async function discardInvoice(id: string): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Unknown invoice." };
  const supabase = await createClient();
  const { data: inv } = await supabase.from("invoices").select("status, invoice_no").eq("id", id).maybeSingle();
  if (!inv) return { ok: false, message: "Invoice not found." };
  if (inv.status === "DRAFT") {
    const { error } = await supabase.from("invoices").delete().eq("id", id);
    if (error) return { ok: false, message: friendlyError(error) };
    revalidatePath("/admin/invoices");
    return { ok: true, message: "Draft deleted." };
  }
  if (inv.status === "CANCELLED") return { ok: false, message: "Already cancelled." };
  const { error } = await supabase.from("invoices").update({ status: "CANCELLED" }).eq("id", id);
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: `${inv.invoice_no} cancelled. Make a new draft if it needs reissuing.` };
}
