import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { formatINR, getMonthBilling } from "@/lib/billing";
import { formatCredits, formatMonth } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = parseMonthParam((await searchParams).month);
  const { startups } = await getMonthBilling(month);
  const totalCredits = startups.reduce((s, r) => s + r.overageCredits, 0);
  const totalAmount = startups.reduce((s, r) => s + r.amount, 0);
  const ym = month.slice(0, 7);

  return (
    <>
      <PageHeader
        title="Meeting room usage"
        description="Use beyond each startup's free credits, priced at the credit value of the property booked. Confirmed bookings only."
        actions={<MonthNav basePath="/admin/billing" month={month} />}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Startups billed" value={startups.length} hint={formatMonth(month)} />
        <StatCard label="Credits beyond free" value={formatCredits(totalCredits)} />
        <StatCard
          label="Amount due"
          value={formatINR(totalAmount)}
          tone="primary"
          hint="at each property's credit value"
        />
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Statements</CardTitle>
            <CardDescription>
              Black-and-white statements. To bill these amounts, generate a usage invoice on the{" "}
              <Link href={`/admin/invoices?month=${ym}`} className="font-semibold text-primary hover:underline">Invoices</Link> page.
            </CardDescription>
          </div>
          {startups.length > 0 && (
            <Button asChild variant="outline">
              <a href={`/api/billing/export?month=${ym}`} download>
                <Download /> Export Excel
              </a>
            </Button>
          )}
        </CardHeader>
        {startups.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Startup</TableHead>
                <TableHead className="text-right">Bookings</TableHead>
                <TableHead className="text-right">Credits beyond free</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {startups.map((s) => (
                <TableRow key={s.startupId}>
                  <TableCell className="font-semibold">{s.startupName}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.bookings}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCredits(s.overageCredits)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatINR(s.amount)}
                  </TableCell>
                  <TableCell>
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/statements/${s.startupId}/${ym}`}>
                        <FileText /> Statement
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">No overage this month. Every booking fit within free credits.</p>
        )}
      </Card>

    </>
  );
}
