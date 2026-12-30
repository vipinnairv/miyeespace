import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText, Printer, TriangleAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/billing";
import { INVOICE_TYPE_LABEL, isNote, type InvoiceType } from "@/lib/invoices";
import { ddmmyyyy, formatMonth, monthStartIST, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { GenerateInvoicesForm, InvoiceRowActions, IssueAllButton } from "@/components/invoices/invoice-actions";
import { ExtraInvoiceForm } from "@/components/invoices/extra-invoice-form";

export const metadata: Metadata = { title: "Invoices" };

const statusBadge = (s: string) =>
  s === "ISSUED" ? <Badge variant="success">Issued</Badge> : s === "DRAFT" ? <Badge variant="accent">Draft</Badge> : <Badge variant="muted">Cancelled</Badge>;

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ month?: string; note?: string }> }) {
  const sp = await searchParams;
  const month = parseMonthParam(sp.month);
  const ym = month.slice(0, 7);
  const supabase = await createClient();
  const [{ data: invoices }, { data: startups }, { data: recentIssued }, { data: allBalances }, { data: refs }] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, invoice_no, status, invoice_type, tenant_code, bill_to_name, net_amount, total, invoice_date, due_date, ref_invoice_id, startup:startups(name)")
      .eq("service_month", month)
      .order("invoice_type")
      .order("bill_to_name"),
    supabase.from("startups").select("id, name, lease_approved_at, tenant_status").order("name"),
    supabase
      .from("invoices")
      .select("id, invoice_no, total, startup:startups(name)")
      .eq("status", "ISSUED")
      .in("invoice_type", ["CONTRACTED", "USAGE", "MANUAL"])
      .order("invoice_date", { ascending: false })
      .limit(300),
    supabase.from("v_invoice_balances").select("invoice_id, total, credited, balance"),
    supabase.from("invoices").select("id, invoice_no").eq("service_month", month).not("invoice_no", "is", null),
  ]);
  const monthIds = new Set((invoices ?? []).map((i) => i.id));
  const balances = (allBalances ?? []).filter((b) => monthIds.has(b.invoice_id!));
  const bal = new Map(balances.map((b) => [b.invoice_id, b]));
  const room = new Map((allBalances ?? []).map((b) => [b.invoice_id, Number(b.total) - Number(b.credited)]));
  const refNo = new Map((refs ?? []).map((r) => [r.id, r.invoice_no]));
  const unapproved = (startups ?? []).filter((s) => !s.lease_approved_at && s.tenant_status !== "EXITED");

  const live = (invoices ?? []).filter((i) => i.status !== "CANCELLED");
  const drafts = live.filter((i) => i.status === "DRAFT");
  const sum = (...types: InvoiceType[]) => live.filter((i) => types.includes(i.invoice_type as InvoiceType)).reduce((s, i) => s + Number(i.total), 0);
  const dueThisMonth = balances.reduce((s, b) => s + Math.max(Number(b.balance), 0), 0);
  const today = todayIST();
  const defaultDate = month === monthStartIST() ? today : month > today ? month : today;

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Monthly seat rent (contracted), consumption (meeting rooms beyond free credits and other charges), manual invoices and credit or debit notes. Export the month to Excel; print one invoice or the whole month as PDF."
        actions={<MonthNav basePath="/admin/invoices" month={month} monthsAhead={1} />}
      />

      {unapproved.length > 0 && (
        <p className="flex items-start gap-2 rounded-md bg-accent-soft px-4 py-3 text-sm text-accent-foreground">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            {unapproved.length} startup{unapproved.length === 1 ? "'s lease is" : "s' leases are"} not approved yet:{" "}
            {unapproved.slice(0, 5).map((s, i) => (
              <span key={s.id}>
                {i > 0 && ", "}
                <Link href={`/admin/startups/${s.id}?tab=lease`} className="font-semibold underline">
                  {s.name}
                </Link>
              </span>
            ))}
            {unapproved.length > 5 && ` and ${unapproved.length - 5} more`}. Check their lease terms before issuing.
          </span>
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Contracted" value={formatINR(sum("CONTRACTED"))} hint={formatMonth(month)} tone="primary" />
        <StatCard label="Consumption & manual" value={formatINR(sum("USAGE", "MANUAL"))} hint={`Notes: +${formatINR(sum("DEBIT_NOTE"))} / −${formatINR(sum("CREDIT_NOTE"))}`} />
        <StatCard label="Unpaid" value={formatINR(dueThisMonth)} hint="On this month's issued invoices" tone={dueThisMonth ? "accent" : undefined} />
        <StatCard label="Drafts to issue" value={drafts.length} hint={`${live.length - drafts.length} issued`} tone={drafts.length ? "accent" : undefined} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Make draft invoices for {formatMonth(month)}</CardTitle>
          <CardDescription>
            Contracted drafts come from each startup&apos;s seat allotments (part months by day, with escalation and rent
            discounts). Consumption drafts come from the month&apos;s{" "}
            <Link href={`/admin/consumption?month=${ym}`} className="font-semibold text-primary hover:underline">
              consumption
            </Link>{" "}
            (bookings are pushed in automatically). Making drafts again replaces the old drafts; issued invoices are never
            changed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GenerateInvoicesForm month={ym} defaultDate={defaultDate} />
        </CardContent>
      </Card>

      <Card id="extra">
        <CardHeader>
          <CardTitle>Manual invoice or credit / debit note</CardTitle>
        </CardHeader>
        <CardContent>
          <ExtraInvoiceForm
            key={sp.note ?? "new"}
            month={ym}
            today={today}
            initialRef={sp.note}
            startups={(startups ?? []).filter((s) => s.tenant_status !== "EXITED")}
            issued={(recentIssued ?? []).map((i) => ({
              id: i.id,
              label: i.invoice_no!,
              startupName: i.startup?.name ?? "",
              total: Number(i.total),
              room: room.get(i.id) ?? Number(i.total),
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{(invoices ?? []).length} invoices</CardTitle>
          <div className="flex flex-wrap gap-2">
            {drafts.length > 0 && <IssueAllButton ids={drafts.map((d) => d.id)} />}
            {live.length > drafts.length && (
              <Button asChild variant="outline">
                <a href={`/invoices/print?month=${ym}`} target="_blank" rel="noopener">
                  <Printer /> Print all issued
                </a>
              </Button>
            )}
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
                <TableHead className="text-right">Balance</TableHead>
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
                  <TableCell>
                    {INVOICE_TYPE_LABEL[i.invoice_type as InvoiceType]}
                    {i.ref_invoice_id && <div className="text-xs text-muted-foreground">against {refNo.get(i.ref_invoice_id) ?? "an earlier invoice"}</div>}
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {ddmmyyyy(i.invoice_date)}
                    <div className="text-muted-foreground">due {ddmmyyyy(i.due_date)}</div>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {i.invoice_type === "CREDIT_NOTE" && "−"}
                    {formatINR(Number(i.total))}
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums">
                    {(() => {
                      const b = bal.get(i.id);
                      if (!b) return <span className="text-muted-foreground">–</span>;
                      const left = Number(b.balance);
                      return left <= 0.009 ? (
                        <Badge variant="success">Paid</Badge>
                      ) : (
                        <span className={i.due_date < today ? "font-semibold text-rose-700" : undefined}>{formatINR(left)}</span>
                      );
                    })()}
                  </TableCell>
                  <TableCell>{statusBadge(i.status)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      {i.status === "ISSUED" && !isNote(i.invoice_type) && (
                        <Button asChild size="sm" variant="ghost" title="Raise a credit or debit note">
                          <Link href={`/admin/invoices?month=${ym}&note=${i.id}#extra`} scroll={false}>
                            Note
                          </Link>
                        </Button>
                      )}
                      <InvoiceRowActions id={i.id} status={i.status} label={i.invoice_no ?? i.bill_to_name} />
                    </div>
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
