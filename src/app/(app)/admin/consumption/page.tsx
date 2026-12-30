import type { Metadata } from "next";
import Link from "next/link";
import { Download, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/billing";
import { formatMonth } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { AddChargeForm, ConsumptionRowActions, PushBookingsButton } from "@/components/accounts/consumption";

export const metadata: Metadata = { title: "Consumption" };

const SOURCE: Record<string, string> = { BOOKING: "Booking", MANUAL: "Added", IMPORT: "Imported" };

export default async function ConsumptionPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = parseMonthParam((await searchParams).month);
  const ym = month.slice(0, 7);
  const supabase = await createClient();
  const [{ data: rows }, { data: startups }] = await Promise.all([
    supabase
      .from("consumptions")
      .select("*, startup:startups(name, tenant_code), invoice:invoices(invoice_no, status)")
      .eq("month", month)
      .order("created_at"),
    supabase.from("startups").select("id, name").neq("tenant_status", "EXITED").order("name"),
  ]);
  const list = (rows ?? []).sort((a, b) => (a.startup?.name ?? "").localeCompare(b.startup?.name ?? ""));
  const chargeable = list.filter((r) => r.chargeable);
  const sum = (xs: typeof list) => xs.reduce((s, r) => s + Number(r.amount), 0);
  const invoiced = chargeable.filter((r) => r.invoice?.status === "ISSUED");

  return (
    <>
      <PageHeader
        title="Consumption"
        description="One-time charges for the month: meeting-room use beyond free credits (pushed from bookings) and anything else you add or import. The month's consumption invoice is made from these."
        actions={<MonthNav basePath="/admin/consumption" month={month} monthsAhead={1} />}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Chargeable" value={formatINR(sum(chargeable))} hint={`${chargeable.length} charges`} tone="primary" />
        <StatCard label="From bookings" value={formatINR(sum(chargeable.filter((r) => r.source === "BOOKING")))} hint="Beyond free credits" />
        <StatCard label="Other charges" value={formatINR(sum(chargeable.filter((r) => r.source !== "BOOKING")))} hint="Added or imported" />
        <StatCard label="On issued invoices" value={formatINR(sum(invoiced))} hint={`${chargeable.length - invoiced.length} not yet invoiced`} tone={chargeable.length - invoiced.length ? "accent" : undefined} />
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Add a charge for {formatMonth(month)}</CardTitle>
            <CardDescription>
              Push bookings first; it brings in new bookings and drops cancelled ones (charges on issued invoices stay as
              they are). Then make the consumption invoices on the{" "}
              <Link href={`/admin/invoices?month=${ym}`} className="font-semibold text-primary hover:underline">
                Invoices
              </Link>{" "}
              page.
            </CardDescription>
          </div>
          <PushBookingsButton month={ym} />
        </CardHeader>
        <CardContent>
          <AddChargeForm month={ym} startups={startups ?? []} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{list.length} charges</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/admin/import#consumption">
                <Upload /> Import Excel
              </Link>
            </Button>
            {list.length > 0 && (
              <Button asChild variant="outline">
                <a href={`/admin/consumption/export?month=${ym}`} download>
                  <Download /> Export Excel
                </a>
              </Button>
            )}
          </div>
        </CardHeader>
        {list.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Startup</TableHead>
                <TableHead>Charge</TableHead>
                <TableHead className="text-right">Qty × price</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((r) => (
                <TableRow key={r.id} className={r.chargeable ? undefined : "opacity-55"}>
                  <TableCell>
                    <div className="font-semibold">{r.startup?.name}</div>
                    <div className="text-xs text-muted-foreground">{r.startup?.tenant_code}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{r.description}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.revenue_head} · {SOURCE[r.source]}
                      {!r.chargeable && " · not charged"}
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-sm whitespace-nowrap tabular-nums">
                    {Number(r.quantity)} × {formatINR(Number(r.unit_price))}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatINR(Number(r.amount))}</TableCell>
                  <TableCell>
                    {r.invoice?.status === "ISSUED" ? (
                      <Badge variant="success">{r.invoice.invoice_no}</Badge>
                    ) : r.invoice?.status === "DRAFT" ? (
                      <Badge variant="accent">Draft</Badge>
                    ) : (
                      <Badge variant="muted">Not yet</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <ConsumptionRowActions id={r.id} chargeable={r.chargeable} source={r.source} locked={r.invoice?.status === "ISSUED"} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">
            No charges for {formatMonth(month)} yet. Push bookings, add a charge or import from Excel.
          </p>
        )}
      </Card>
    </>
  );
}
