import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/billing";
import { INVOICE_TYPE_LABEL, readLines, rupeesInWords, serviceMonthLabel, type InvoiceType } from "@/lib/invoices";
import { ddmmyyyy, formatCredits } from "@/lib/utils";
import { PrintButton } from "@/components/billing/print-button";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePrintPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  const [{ invoiceId }, profile] = await Promise.all([params, requireProfile()]);
  if (!/^[0-9a-f-]{36}$/.test(invoiceId)) notFound();
  const supabase = await createClient();
  // RLS: admins see their organisation's invoices; founders their startup's issued ones.
  const { data: inv } = await supabase.from("invoices").select("*").eq("id", invoiceId).maybeSingle();
  if (!inv) notFound();

  const org = profile.organization;
  const lines = readLines(inv.lines);
  const usage = inv.invoice_type === "USAGE";
  const orgAddress = [org?.address, org?.city].filter(Boolean).join(", ");
  const gst = Number(inv.cgst) + Number(inv.sgst) + Number(inv.igst);
  const backHref = profile.role === "ADMIN" ? `/admin/invoices?month=${inv.service_month.slice(0, 7)}` : "/invoices";

  return (
    <div className="mx-auto max-w-[210mm]">
      <div className="mb-4 flex items-center justify-between px-4 print:hidden">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <PrintButton />
      </div>

      <article className="relative bg-white px-10 py-12 text-[13px] leading-relaxed text-black shadow-sm print:px-0 print:py-0 print:shadow-none">
        {inv.status !== "ISSUED" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="-rotate-12 text-7xl font-bold tracking-widest text-neutral-200 uppercase">
              {inv.status === "DRAFT" ? "Draft" : "Cancelled"}
            </span>
          </div>
        )}
        <header className="relative flex items-start justify-between gap-6 border-b-2 border-black pb-6">
          <div className="flex items-start gap-4">
            {org?.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element -- printed in black and white
              <img src={org.logo_url} alt="" className="size-14 object-contain grayscale" />
            )}
            <div>
              <div className="text-lg font-bold">{org?.name ?? "MiyeeSpace"}</div>
              {orgAddress && <div className="text-neutral-600">{orgAddress}</div>}
              {org?.state && <div className="text-neutral-600">State: {org.state}</div>}
              {org?.gstin && <div className="text-neutral-600">GSTIN: {org.gstin}</div>}
              {org?.contact_email && <div className="text-neutral-600">{org.contact_email}</div>}
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold uppercase tracking-wide">{gst > 0 ? "Tax invoice" : "Invoice"}</div>
            <div className="font-mono">{inv.invoice_no ?? "Not yet numbered"}</div>
            <div className="mt-1 text-xs">{INVOICE_TYPE_LABEL[inv.invoice_type as InvoiceType]}</div>
          </div>
        </header>

        <section className="relative grid grid-cols-2 gap-6 py-6">
          <div>
            <div className="text-xs font-bold uppercase text-neutral-500">Bill to</div>
            <div className="font-bold">{inv.bill_to_name}</div>
            {inv.bill_to_address && <div className="whitespace-pre-line">{inv.bill_to_address}</div>}
            {inv.bill_to_gstin && <div>GSTIN: {inv.bill_to_gstin}</div>}
            {inv.place_of_supply && <div>Place of supply: {inv.place_of_supply}</div>}
            {inv.tenant_code && <div className="text-neutral-600">Tenant code: {inv.tenant_code}</div>}
          </div>
          <dl className="grid grid-cols-[auto_auto] content-start justify-end gap-x-4 gap-y-1 text-right">
            <dt className="text-neutral-500">Service month</dt>
            <dd className="font-bold">{serviceMonthLabel(inv.service_month)}</dd>
            <dt className="text-neutral-500">Invoice date</dt>
            <dd>{ddmmyyyy(inv.invoice_date)}</dd>
            <dt className="text-neutral-500">Payment due</dt>
            <dd className="font-bold">{ddmmyyyy(inv.due_date)}</dd>
          </dl>
        </section>

        <table className="relative w-full border-collapse tabular-nums">
          <thead>
            <tr className="border-y border-black text-left text-xs uppercase">
              <th className="w-8 py-2 pr-2 font-bold">#</th>
              <th className="py-2 pr-2 font-bold">Description</th>
              <th className="py-2 pr-2 text-right font-bold">{usage ? "Credits" : "Qty"}</th>
              <th className="py-2 pr-2 text-right font-bold">{usage ? "Rate / credit" : "Rate / month"}</th>
              <th className="py-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className="border-b border-neutral-300 align-top">
                <td className="py-2 pr-2">{i + 1}</td>
                <td className="py-2 pr-2">{l.description}</td>
                <td className="py-2 pr-2 text-right">{formatCredits(l.quantity)}</td>
                <td className="py-2 pr-2 text-right">{formatINR(l.rate)}</td>
                <td className="py-2 text-right">{formatINR(l.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="relative mt-6 flex flex-col items-end gap-2">
          <dl className="w-80 text-sm tabular-nums">
            <div className="flex justify-between">
              <dt>Net amount</dt>
              <dd>{formatINR(Number(inv.net_amount))}</dd>
            </div>
            {Number(inv.cgst) > 0 && (
              <div className="flex justify-between">
                <dt>CGST @ {Number(org?.gst_rate ?? 0) / 2}%</dt>
                <dd>{formatINR(Number(inv.cgst))}</dd>
              </div>
            )}
            {Number(inv.sgst) > 0 && (
              <div className="flex justify-between">
                <dt>SGST @ {Number(org?.gst_rate ?? 0) / 2}%</dt>
                <dd>{formatINR(Number(inv.sgst))}</dd>
              </div>
            )}
            {Number(inv.igst) > 0 && (
              <div className="flex justify-between">
                <dt>IGST @ {Number(org?.gst_rate ?? 0)}%</dt>
                <dd>{formatINR(Number(inv.igst))}</dd>
              </div>
            )}
          </dl>
          <div className="w-80 border-2 border-black px-4 py-3">
            <div className="text-xs font-bold uppercase">Total payable</div>
            <div className="text-right text-2xl font-bold tabular-nums">{formatINR(Number(inv.total))}</div>
          </div>
          <p className="max-w-md text-right text-xs">{rupeesInWords(Number(inv.total))}</p>
        </section>

        <footer className="relative mt-12 border-t border-neutral-300 pt-4 text-xs text-neutral-600">
          {gst === 0 && "No GST is charged on this invoice. "}
          {inv.notes && <span>{inv.notes} </span>}
          This is a computer-generated invoice. Questions: contact the {org?.name ?? "facility"} team
          {org?.contact_email ? ` at ${org.contact_email}` : ""}.
        </footer>
      </article>
    </div>
  );
}
