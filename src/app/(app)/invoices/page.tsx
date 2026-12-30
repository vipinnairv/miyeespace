import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/billing";
import { INVOICE_TYPE_LABEL, serviceMonthLabel, type InvoiceType } from "@/lib/invoices";
import { ddmmyyyy, todayIST } from "@/lib/utils";
import { loadLedger } from "@/lib/ledger";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/credits/stat-card";
import { LedgerTable } from "@/components/accounts/ledger-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Invoices" };

/** A founder's issued invoices (RLS shows only their startup's issued ones). */
export default async function FounderInvoicesPage() {
  const profile = await requireRole("FOUNDER");
  const supabase = await createClient();
  const [{ data: invoices }, { data: balances }, ledger] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, invoice_no, invoice_type, service_month, invoice_date, due_date, total")
      .order("invoice_date", { ascending: false })
      .limit(100),
    supabase.from("v_invoice_balances").select("invoice_id, balance"),
    profile.startup_id ? loadLedger(profile.startup_id) : Promise.resolve(null),
  ]);
  const bal = new Map((balances ?? []).map((b) => [b.invoice_id, Number(b.balance)]));
  const today = todayIST();

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Invoices and notes issued to your startup, what you have paid and what is still due. Open one to print or save it as a PDF."
      />
      {ledger && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <StatCard label={ledger.outstanding < 0 ? "Advance with us" : "Due now"} value={formatINR(Math.abs(ledger.outstanding))} hint={ledger.open.length ? `${ledger.open.length} unpaid` : "All paid"} tone={ledger.outstanding > 0 ? "accent" : "primary"} />
          <StatCard label="Invoiced" value={formatINR(ledger.invoiced)} hint="All time" />
          <StatCard label="Paid" value={formatINR(ledger.received)} hint="Including TDS" />
        </div>
      )}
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
                <TableHead className="text-right">Balance</TableHead>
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
                  <TableCell className="text-right font-semibold tabular-nums">
                    {i.invoice_type === "CREDIT_NOTE" && "−"}
                    {formatINR(Number(i.total))}
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums">
                    {!bal.has(i.id) ? (
                      <span className="text-muted-foreground">–</span>
                    ) : bal.get(i.id)! <= 0.009 ? (
                      <Badge variant="success">Paid</Badge>
                    ) : (
                      <span className={i.due_date < today ? "font-semibold text-rose-700" : undefined}>{formatINR(bal.get(i.id)!)}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="p-8 text-center text-sm text-muted-foreground">No invoices yet.</p>
        )}
      </Card>
      {ledger && ledger.entries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Statement of account</CardTitle>
          </CardHeader>
          <LedgerTable entries={ledger.entries} canEdit={false} />
        </Card>
      )}
    </>
  );
}
