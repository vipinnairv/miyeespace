import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/billing/print-button";
import { InvoiceDocument } from "@/components/invoices/invoice-document";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePrintPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  const [{ invoiceId }, profile] = await Promise.all([params, requireProfile()]);
  if (!/^[0-9a-f-]{36}$/.test(invoiceId)) notFound();
  const supabase = await createClient();
  // RLS: admins see their organisation's invoices; founders their startup's issued ones.
  const { data: inv } = await supabase.from("invoices").select("*").eq("id", invoiceId).maybeSingle();
  if (!inv) notFound();
  const [{ data: ref }, { data: startup }] = await Promise.all([
    inv.ref_invoice_id
      ? supabase.from("invoices").select("invoice_no").eq("id", inv.ref_invoice_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("startups").select("invoice_terms").eq("id", inv.startup_id).maybeSingle(),
  ]);
  const backHref = profile.role === "ADMIN" ? `/admin/invoices?month=${inv.service_month.slice(0, 7)}` : "/invoices";

  return (
    <div className="mx-auto max-w-[210mm]">
      <div className="mb-4 flex items-center justify-between px-4 print:hidden">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <PrintButton />
      </div>
      <InvoiceDocument inv={inv} org={profile.organization} refNo={ref?.invoice_no} terms={startup?.invoice_terms} />
    </div>
  );
}
