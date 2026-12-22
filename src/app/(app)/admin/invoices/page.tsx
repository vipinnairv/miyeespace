import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/billing";
import { INVOICE_TYPE_LABEL, type InvoiceType } from "@/lib/invoices";
import { ddmmyyyy, formatMonth, monthStartIST, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { GenerateInvoicesForm, InvoiceRowActions, IssueAllButton } from "@/components/invoices/invoice-actions";

export const metadata: Metadata = { title: "Invoices" };

const statusBadge = (s: string) =>
  s === "ISSUED" ? <Badge variant="success">Issued</Badge> : s === "DRAFT" ? <Badge variant="accent">Draft</Badge> : <Badge variant="muted">Cancelled</Badge>;

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = parseMonthParam((await searchParams).month);
  const ym = month.slice(0, 7);
  const supabase = await createClient();
  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, invoice_no, status, invoice_type, tenant_code, bill_to_name, net_amount, total, invoice_date, due_date, startup:startups(name)")
    .eq("service_month", month)
    .order("invoice_type")
    .order("bill_to_name");

  const live = (invoices ?? []).filter((i) => i.status !== "CANCELLED");
  const drafts = live.filter((i) => i.status === "DRAFT");
  const sum = (type: InvoiceType) => live.filter((i) => i.invoice_type === type).reduce((s, i) => s + Number(i.total), 0);
  const today = todayIST();
  const defaultDate = month === monthStartIST() ? today : month > today ? month : today;

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Monthly seat rent (contracted) and meeting-room use beyond free credits. Export the month to Excel for your accounts; each invoice also prints as a PDF."
        actions={<MonthNav basePath="/admin/invoices" month={month} monthsAhead={1} />}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Contracted" value={formatINR(sum("CONTRACTED"))} hint={formatMonth(month)} tone="primary" />
        <StatCard label="Meeting room usage" value={formatINR(sum("USAGE"))} hint={formatMonth(month)} />
        <StatCard label="Drafts to issue" value={drafts.length} hint={`${live.length - drafts.length} issued`} tone={drafts.length ? "accent" : undefined} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Make draft invoices for {formatMonth(month)}</CardTitle>
          <CardDescription>
            Contracted drafts come from each startup&apos;s seat allotments (part months are charged by day). Usage drafts
            come from confirmed bookings beyond free credits. Making drafts again replaces the old drafts; issued invoices
            are never changed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GenerateInvoicesForm month={ym} defaultDate={defaultDate} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{(invoices ?? []).length} invoices</CardTitle>
          <div className="flex flex-wrap gap-2">
            {drafts.length > 0 && <IssueAllButton ids={drafts.map((d) => d.id)} />}
            {(invoices ?? []).length > 0 && (
              <Button asChild variant="outline">
                <a href={`/api/invoices/export?month=${ym}`} download>
                  <Download /> Export Excel
                </a>
              </Button>
            )}
          </div>
        </CardHeader>
        {(invoices ?? []).length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Bill to</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(invoices ?? []).map((i) => (
                <TableRow key={i.id} className={i.status === "CANCELLED" ? "opacity-60" : undefined}>
                  <TableCell className="whitespace-nowrap">
                    <Link href={`/invoices/${i.id}`} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                      <FileText className="size-4" /> {i.invoice_no ?? "Draft"}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold">{i.bill_to_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {[i.tenant_code, i.startup?.name !== i.bill_to_name ? i.startup?.name : null].filter(Boolean).join(" · ")}
                    </div>
                  </TableCell>
                  <TableCell>{INVOICE_TYPE_LABEL[i.invoice_type as InvoiceType]}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {ddmmyyyy(i.invoice_date)}
                    <div className="text-muted-foreground">due {ddmmyyyy(i.due_date)}</div>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatINR(Number(i.total))}</TableCell>
                  <TableCell>{statusBadge(i.status)}</TableCell>
                  <TableCell>
                    <InvoiceRowActions id={i.id} status={i.status} label={i.invoice_no ?? i.bill_to_name} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">No invoices for {formatMonth(month)} yet. Make drafts above.</p>
        )}
      </Card>
    </>
  );
}
