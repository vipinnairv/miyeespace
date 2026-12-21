import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { formatINR, getMonthBilling } from "@/lib/billing";
import { formatCredits, formatMonth } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { RateForm } from "@/components/billing/rate-form";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = parseMonthParam((await searchParams).month);
  const { rate, startups } = await getMonthBilling(month);
  const totalCredits = startups.reduce((s, r) => s + r.overageCredits, 0);
  const totalAmount = rate === null ? null : startups.reduce((s, r) => s + (r.amount ?? 0), 0);
  const ym = month.slice(0, 7);

  return (
    <>
      <PageHeader
        title="Billing"
        description="Overage beyond free credits, by startup. Confirmed bookings only."
        actions={<MonthNav basePath="/admin/billing" month={month} />}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Startups billed" value={startups.length} hint={formatMonth(month)} />
        <StatCard label="Overage credits" value={formatCredits(totalCredits)} />
        <StatCard
          label="Amount due"
          value={totalAmount === null ? "Set a rate" : formatINR(totalAmount)}
          tone={totalAmount === null ? "accent" : "primary"}
          hint={rate === null ? "No overage rate for this month" : `at ${formatINR(rate)} per credit`}
        />
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Statements</CardTitle>
            <CardDescription>Black-and-white statements. GST is added only if you set a GST rate in Settings &amp; branding.</CardDescription>
          </div>
          {startups.length > 0 && (
            <Button asChild variant="outline">
              <a href={`/api/billing/export?month=${ym}`} download>
                <Download /> Export CSV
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
                <TableHead className="text-right">Overage credits</TableHead>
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
                    {s.amount === null ? "—" : formatINR(s.amount)}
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

      <Card>
        <CardHeader>
          <CardTitle>Overage rate</CardTitle>
          <CardDescription>
            The price of one credit beyond the free allowance. A rate applies from its start month until a newer one
            replaces it, so past statements keep the rate they were billed at.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RateForm month={month} current={rate} />
        </CardContent>
      </Card>
    </>
  );
}
