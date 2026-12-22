import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/billing";
import { INVOICE_TYPE_LABEL, serviceMonthLabel, type InvoiceType } from "@/lib/invoices";
import { ddmmyyyy } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Invoices" };

/** A founder's issued invoices (RLS shows only their startup's issued ones). */
export default async function FounderInvoicesPage() {
  await requireRole("FOUNDER");
  const supabase = await createClient();
  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, invoice_no, invoice_type, service_month, invoice_date, due_date, total")
    .order("invoice_date", { ascending: false })
    .limit(100);

  return (
    <>
      <PageHeader title="Invoices" description="Invoices issued to your startup. Open one to print or save it as a PDF." />
      <Card>
        {(invoices ?? []).length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>For</TableHead>
                <TableHead>Dated</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(invoices ?? []).map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    <Link href={`/invoices/${i.id}`} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                      <FileText className="size-4" /> {i.invoice_no}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {INVOICE_TYPE_LABEL[i.invoice_type as InvoiceType]} · {serviceMonthLabel(i.service_month)}
                  </TableCell>
                  <TableCell>{ddmmyyyy(i.invoice_date)}</TableCell>
                  <TableCell>{ddmmyyyy(i.due_date)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatINR(Number(i.total))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="p-8 text-center text-sm text-muted-foreground">No invoices yet.</p>
        )}
      </Card>
    </>
  );
}
