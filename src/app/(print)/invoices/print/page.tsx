import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOrgRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatMonth } from "@/lib/utils";
import { PrintButton } from "@/components/billing/print-button";
import { InvoiceDocument } from "@/components/invoices/invoice-document";

export const metadata: Metadata = { title: "Print invoices" };

const TYPES = ["CONTRACTED", "USAGE", "MANUAL", "CREDIT_NOTE", "DEBIT_NOTE"] as const;

/**
 * Every issued invoice of a month on one page, one per sheet: print or "Save as
 * PDF" once instead of opening each invoice. Admins only.
 */
export default async function BulkPrintPage({ searchParams }: { searchParams: Promise<{ month?: string; type?: string; status?: string }> }) {
  const sp = await searchParams;
  const profile = await requireOrgRole("ADMIN");
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? "") ? `${sp.month}-01` : null;
  const type = TYPES.find((t) => t === sp.type);
  const drafts = sp.status === "DRAFT";
  const supabase = await createClient();
  let q = supabase
    .from("invoices")
    .select("*")
    .eq("status", drafts ? "DRAFT" : "ISSUED")
    .order("invoice_no")
    .order("bill_to_name")
    .limit(300);
  if (month) q = q.eq("service_month", month);
  if (type) q = q.eq("invoice_type", type);
  const { data: invoices } = await q;
  const list = invoices ?? [];
  const refIds = [...new Set(list.map((i) => i.ref_invoice_id).filter((x): x is string => Boolean(x)))];
  const startupIds = [...new Set(list.map((i) => i.startup_id))];
  const [{ data: refs }, { data: startups }] = await Promise.all([
    refIds.length ? supabase.from("invoices").select("id, invoice_no").in("id", refIds) : Promise.resolve({ data: [] }),
    startupIds.length ? supabase.from("startups").select("id, invoice_terms").in("id", startupIds) : Promise.resolve({ data: [] }),
  ]);
  const refNo = new Map((refs ?? []).map((r) => [r.id, r.invoice_no]));
  const terms = new Map((startups ?? []).map((s) => [s.id, s.invoice_terms]));

  return (
    <div className="mx-auto max-w-[210mm]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4 print:hidden">
        <Link
          href={month ? `/admin/invoices?month=${month.slice(0, 7)}` : "/admin/invoices"}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back
        </Link>
        <span className="text-sm text-muted-foreground">
          {list.length} {drafts ? "draft" : "issued"} {list.length === 1 ? "document" : "documents"}
          {month ? ` · ${formatMonth(month)}` : ""} · one per page. Choose &ldquo;Save as PDF&rdquo; in the print dialog for a single file.
        </span>
        <PrintButton />
      </div>
      {list.length ? (
        <div className="flex flex-col gap-6 print:gap-0">
          {list.map((inv) => (
            <InvoiceDocument
              key={inv.id}
              inv={inv}
              org={profile.organization}
              refNo={inv.ref_invoice_id ? refNo.get(inv.ref_invoice_id) : null}
              terms={terms.get(inv.startup_id)}
            />
          ))}
        </div>
      ) : (
        <p className="px-4 text-sm text-muted-foreground">Nothing to print for this selection.</p>
      )}
    </div>
  );
}
