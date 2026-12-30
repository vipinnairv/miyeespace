import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatINR, round2 } from "@/lib/billing";
import { addDays, addMonths, ddmmyyyy, formatMonth, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { DeletePaymentButton, PaymentForm } from "@/components/accounts/payment-form";

export const metadata: Metadata = { title: "Payments" };

const BUCKETS = ["Not yet due", "1–30 days", "31–60 days", "61–90 days", "Over 90 days"] as const;
function bucket(due: string, today: string) {
  if (due >= today) return 0;
  const days = Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000);
  return days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
}

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = parseMonthParam((await searchParams).month);
  const monthEnd = addDays(addMonths(month, 1), -1);
  const today = todayIST();
  const supabase = await createClient();
  const [{ data: startups }, { data: invoices }, { data: balances }, { data: payments }, { data: advances }] = await Promise.all([
    supabase.from("startups").select("id, name, tenant_code").order("name"),
    supabase.from("invoices").select("id, startup_id, invoice_no, invoice_date, due_date, invoice_type").eq("status", "ISSUED"),
    supabase.from("v_invoice_balances").select("invoice_id, startup_id, balance"),
    supabase
      .from("payments")
      .select("*, startup:startups(name), invoice:invoices(invoice_no)")
      .gte("received_on", month)
      .lte("received_on", monthEnd)
      .order("received_on", { ascending: false }),
    supabase.from("payments").select("startup_id, amount, tds_amount").is("invoice_id", null),
  ]);

  const invById = new Map((invoices ?? []).map((i) => [i.id, i]));
  type Row = { id: string; name: string; code: string | null; buckets: number[]; due: number; advance: number; open: { id: string; invoiceNo: string; balance: number }[] };
  const rows = new Map<string, Row>(
    (startups ?? []).map((s) => [s.id, { id: s.id, name: s.name, code: s.tenant_code, buckets: [0, 0, 0, 0, 0], due: 0, advance: 0, open: [] }]),
  );
  for (const b of balances ?? []) {
    const inv = invById.get(b.invoice_id!);
    const row = rows.get(b.startup_id!);
    const bal = Number(b.balance);
    if (!inv || !row || bal <= 0.009) continue;
    row.buckets[bucket(inv.due_date, today)]! += bal;
    row.due = round2(row.due + bal);
    row.open.push({ id: inv.id, invoiceNo: inv.invoice_no!, balance: bal });
  }
  for (const a of advances ?? []) {
    const row = rows.get(a.startup_id);
    if (row) row.advance = round2(row.advance + Number(a.amount) + Number(a.tds_amount));
  }
  const owing = [...rows.values()].filter((r) => r.due > 0 || r.advance > 0).sort((a, b) => b.due - a.due);
  const totals = BUCKETS.map((_, i) => owing.reduce((s, r) => s + r.buckets[i]!, 0));
  const totalDue = owing.reduce((s, r) => s + r.due, 0);
  const received = (payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const tds = (payments ?? []).reduce((s, p) => s + Number(p.tds_amount), 0);

  return (
    <>
      <PageHeader
        title="Payments"
        description="Record what startups pay, see what is still due and how old it is. Each startup's full statement is on its Account tab."
        actions={<MonthNav basePath="/admin/payments" month={month} />}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Outstanding" value={formatINR(totalDue)} hint={`${owing.filter((r) => r.due > 0).length} startups`} tone="accent" />
        <StatCard label="Overdue 30+ days" value={formatINR(totals[2]! + totals[3]! + totals[4]!)} hint="Follow up" />
        <StatCard label={`Received in ${formatMonth(month).split(" ")[0]}`} value={formatINR(received)} hint={`${(payments ?? []).length} payment${(payments ?? []).length === 1 ? "" : "s"}`} tone="primary" />
        <StatCard label="TDS deducted" value={formatINR(tds)} hint="Claim against Form 26AS" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Record a payment</CardTitle>
          <CardDescription>Choose the startup and the invoice it settles; the amount fills in with what is due.</CardDescription>
        </CardHeader>
        <CardContent>
          <PaymentForm today={today} startups={[...rows.values()].map((r) => ({ id: r.id, name: r.name, open: r.open }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Who owes what</CardTitle>
          <CardDescription>Unpaid issued invoices by how long they are past due. Advances are payments not tied to an invoice.</CardDescription>
        </CardHeader>
        {owing.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Startup</TableHead>
                {BUCKETS.map((b) => (
                  <TableHead key={b} className="text-right">
                    {b}
                  </TableHead>
                ))}
                <TableHead className="text-right">Total due</TableHead>
                <TableHead className="text-right">Advance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {owing.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Link href={`/admin/startups/${r.id}?tab=account`} className="font-semibold text-primary hover:underline">
                      {r.name}
                    </Link>
                    {r.code && <div className="text-xs text-muted-foreground">{r.code}</div>}
                  </TableCell>
                  {r.buckets.map((v, i) => (
                    <TableCell key={i} className={`text-right tabular-nums ${i >= 2 && v ? "font-semibold text-rose-700" : ""}`}>
                      {v ? formatINR(v) : "–"}
                    </TableCell>
                  ))}
                  <TableCell className="text-right font-bold tabular-nums">{formatINR(r.due)}</TableCell>
                  <TableCell className="text-right tabular-nums text-emerald-700">{r.advance ? formatINR(r.advance) : "–"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">Nothing outstanding. Every issued invoice is paid.</p>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payments received in {formatMonth(month)}</CardTitle>
        </CardHeader>
        {(payments ?? []).length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Startup</TableHead>
                <TableHead>Against</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">TDS</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(payments ?? []).map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="whitespace-nowrap">{ddmmyyyy(p.received_on)}</TableCell>
                  <TableCell className="font-semibold">{p.startup?.name}</TableCell>
                  <TableCell>{p.invoice?.invoice_no ?? <span className="text-muted-foreground">Advance</span>}</TableCell>
                  <TableCell className="text-sm">
                    {p.mode}
                    {p.reference && <div className="text-xs text-muted-foreground">{p.reference}</div>}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatINR(Number(p.amount))}</TableCell>
                  <TableCell className="text-right tabular-nums">{Number(p.tds_amount) ? formatINR(Number(p.tds_amount)) : "–"}</TableCell>
                  <TableCell>
                    <DeletePaymentButton id={p.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">No payments recorded in {formatMonth(month)}.</p>
        )}
      </Card>
    </>
  );
}
