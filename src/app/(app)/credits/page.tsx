import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCreditSnapshot } from "@/lib/queries";
import { TIER_LABEL } from "@/lib/domain";
import { addMonths, cn, formatCredits, formatDate, formatMonth, monthStartIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";

export const metadata: Metadata = { title: "Credit ledger" };

const TYPE_BADGE = {
  ALLOCATION: { label: "Allowance", variant: "default" },
  DEDUCTION: { label: "Booking", variant: "muted" },
  REFUND: { label: "Refund", variant: "success" },
} as const;

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [{ month: rawMonth }, profile] = await Promise.all([searchParams, requireRole("FOUNDER")]);
  const startup = profile.startup!;
  const current = monthStartIST();
  const month = rawMonth && /^\d{4}-\d{2}$/.test(rawMonth) ? `${rawMonth}-01` : current;

  const supabase = await createClient();
  const [snapshot, { data: ledger }, { data: overage }] = await Promise.all([
    getCreditSnapshot(startup, month),
    supabase
      .from("credit_ledger")
      .select("id, created_at, type, amount, note, booking_id")
      .eq("startup_id", startup.id)
      .eq("period_month", month)
      .order("created_at", { ascending: false }),
    supabase.from("v_overage_billable").select("overage_credits").eq("startup_id", startup.id).eq("period_month", month),
  ]);
  // An allowance shares its timestamp with the booking that triggered it; list it first (oldest).
  const rows = [...(ledger ?? [])].sort(
    (x, y) => y.created_at.localeCompare(x.created_at) || Number(x.type === "ALLOCATION") - Number(y.type === "ALLOCATION"),
  );
  const describe = (note: string | null) =>
    note?.replace(/\b(DRAWING_BOARD|LAUNCHPAD|LIFTOFF)\b/, (t) => TIER_LABEL[t as keyof typeof TIER_LABEL]) ?? "—";
  const overageTotal = (overage ?? []).reduce((sum, r) => sum + Number(r.overage_credits), 0);
  const refunded = (ledger ?? []).filter((l) => l.type === "REFUND").reduce((s, l) => s + Number(l.amount), 0);

  const monthParam = (m: string) => m.slice(0, 7);
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);

  return (
    <>
      <PageHeader
        title="Credit ledger"
        description={
          <>
            {startup.name} · <Badge variant="accent">{TIER_LABEL[startup.tier]}</Badge> ·{" "}
            {formatCredits(startup.monthly_credits)} free credits each month
          </>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={`/statements/${startup.id}/${monthParam(month)}`}>
                <FileText /> Statement
              </Link>
            </Button>
            <Button variant="outline" size="icon" asChild aria-label="Previous month">
              <Link href={`/credits?month=${monthParam(prev)}`}>
                <ChevronLeft />
              </Link>
            </Button>
            <span className="min-w-36 text-center font-semibold">{formatMonth(month)}</span>
            <Button variant="outline" size="icon" asChild={next <= current} disabled={next > current} aria-label="Next month">
              {next <= current ? (
                <Link href={`/credits?month=${monthParam(next)}`}>
                  <ChevronRight />
                </Link>
              ) : (
                <ChevronRight />
              )}
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Allowance" value={formatCredits(snapshot.allocated)} hint={snapshot.allocated === 0 ? "Outside contract" : "Free credits"} />
        <StatCard label="Used" value={formatCredits(snapshot.used)} hint={refunded > 0 ? `After ${formatCredits(refunded)} refunded` : "Net of refunds"} />
        <StatCard label="Remaining" value={formatCredits(snapshot.balance)} tone="primary" hint="Unused credits don't roll over" />
        <StatCard
          label="Overage billed"
          value={formatCredits(overageTotal)}
          tone={overageTotal > 0 ? "accent" : "default"}
          hint="Confirmed bookings beyond allowance"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transactions</CardTitle>
        </CardHeader>
        {rows.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Details</TableHead>
                <TableHead className="text-right">Credits</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((l) => {
                const t = TYPE_BADGE[l.type];
                const amount = Number(l.amount);
                return (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(l.created_at)}</TableCell>
                    <TableCell>
                      <Badge variant={t.variant}>{t.label}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{describe(l.note)}</TableCell>
                    <TableCell className={cn("text-right font-semibold tabular-nums", amount > 0 ? "text-success" : "text-foreground")}>
                      {amount > 0 ? "+" : "−"}
                      {formatCredits(Math.abs(amount))}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">
            No activity this month. The allowance is credited with the month&apos;s first booking.
          </p>
        )}
      </Card>
    </>
  );
}
