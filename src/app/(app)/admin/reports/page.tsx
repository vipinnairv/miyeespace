import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Download } from "lucide-react";
import {
  contracts,
  loadReportData,
  occupancy,
  OPEN_HOURS_PER_DAY,
  REPORT_TAB_LABEL,
  REPORT_TABS,
  rooms,
  startupRows,
  trend,
  WEEKDAYS,
  WHO_LABEL,
  type ReportData,
  type ReportTab,
} from "@/lib/reports";
import { DAY_START_HOUR } from "@/lib/domain";
import { addMonths, cn, ddmmyyyy, formatCredits, formatMonth } from "@/lib/utils";
import { inr, inrShort, hrs, pctText } from "@/lib/report-format";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { BarTrend, Heatmap, HBars, Meter, SERIES } from "@/components/reports/charts";

export const metadata: Metadata = { title: "Reports" };

type Search = { tab?: string; month?: string; property?: string };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const tab: ReportTab = (REPORT_TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as ReportTab) : "overview";
  const month = parseMonthParam(sp.month);
  const propertyParam = /^[0-9a-f-]{36}$/.test(sp.property ?? "") ? sp.property! : null;
  // Trends cover the 12 months up to the chosen one.
  const from = tab === "overview" || tab === "revenue" || tab === "occupancy" ? addMonths(month, -11) : month;
  const data = await loadReportData(from, month, propertyParam);
  const property = data.properties.find((p) => p.id === propertyParam) ?? null;

  const keep = { tab, ...(property ? { property: property.id } : {}) };
  const qs = (extra: Record<string, string>) =>
    new URLSearchParams({ month: month.slice(0, 7), ...(property ? { property: property.id } : {}), ...extra }).toString();
  const exportHref = `/api/reports/export?${qs({ tab })}`;

  return (
    <>
      <PageHeader
        title="Reports"
        description={`MIS for ${property ? property.name : "all properties"} · ${formatMonth(month)}. Confirmed bookings only; rent prorated by days, as on invoices.`}
        actions={<MonthNav basePath="/admin/reports" month={month} extra={keep} />}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1 rounded-lg border bg-card p-1" aria-label="Reports">
          {REPORT_TABS.map((t) => (
            <Link
              key={t}
              href={`/admin/reports?${qs({ tab: t })}`}
              aria-current={t === tab ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground",
                t === tab && "bg-primary text-primary-foreground hover:text-primary-foreground",
              )}
            >
              {REPORT_TAB_LABEL[t]}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {data.properties.length > 1 && (
            <form className="flex items-center gap-2" action="/admin/reports">
              <input type="hidden" name="tab" value={tab} />
              <input type="hidden" name="month" value={month.slice(0, 7)} />
              <Select name="property" defaultValue={property?.id ?? ""} aria-label="Property" className="h-9 w-48">
                <option value="">All properties</option>
                {data.properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="outline" size="sm">
                Show
              </Button>
            </form>
          )}
          <Button asChild variant="outline" size="sm">
            <a href={exportHref} download>
              <Download /> Export Excel
            </a>
          </Button>
        </div>
      </div>

      {tab === "overview" && <Overview data={data} month={month} />}
      {tab === "occupancy" && <Occupancy data={data} month={month} />}
      {tab === "rooms" && <Rooms data={data} month={month} />}
      {tab === "startups" && <Startups data={data} month={month} />}
      {tab === "revenue" && <Revenue data={data} month={month} />}
      {tab === "contracts" && <Contracts data={data} />}
    </>
  );
}

const shortMonth = (m: string) => new Date(`${m}T00:00:00Z`).toLocaleString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

function Section({ title, description, children, className }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function UnitsHint() {
  return (
    <p className="flex items-start gap-2 rounded-md bg-accent-soft px-3 py-2 text-xs text-accent-foreground">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      <span>
        Occupancy % needs to know how many of each seat plan a building has. Set <strong>Units in building</strong> on each
        seat plan under{" "}
        <Link href="/admin/properties" className="font-semibold underline">
          Properties &amp; pricing
        </Link>
        .
      </span>
    </p>
  );
}

// ---------------------------------------------------------------------------

function Overview({ data, month }: { data: ReportData; month: string }) {
  const occ = occupancy(data, month);
  const rm = rooms(data, month);
  const tr = trend(data);
  const cur = tr.at(-1)!;
  const ct = contracts(data);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Seat occupancy"
          value={occ.occupancyNow == null ? `${occ.seatsNow} seats` : pctText(occ.occupancyNow)}
          hint={
            occ.occupancyNow == null
              ? "occupied · set units for %"
              : `${occ.seatsNowTracked} of ${occ.seatCapacity} seats on ${ddmmyyyy(occ.referenceDay)}`
          }
          tone="primary"
        />
        <StatCard label="Meeting room use" value={rm.utilisation == null ? "—" : pctText(rm.utilisation)} hint={`${hrs(rm.totalHours)} booked of ${hrs(rm.openHours)} open`} />
        <StatCard label="Billable this month" value={inr(cur.total)} hint={`Rent ${inr(cur.rent)} · rooms ${inr(cur.usage + cur.outside)}`} tone="accent" />
        <StatCard
          label="Contracts ending ≤ 90 days"
          value={ct.endingSoon.length}
          hint={ct.ended.length ? `${ct.ended.length} ended but still hold seats` : "renewals to plan"}
        />
      </div>
      {occ.untrackedPlans > 0 && <UnitsHint />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Billable revenue, last 12 months" description="Seat rent, meeting rooms beyond free credits, and outside parties.">
          <RevenueChart tr={tr} />
        </Section>
        <Section
          title={occ.seatCapacity > 0 ? "Seat occupancy, last 12 months" : "Seats occupied, last 12 months"}
          description={occ.seatCapacity > 0 ? "Average over each month, for seat plans with units set." : "Average seats allotted each month."}
        >
          <OccupancyChart tr={tr} hasCapacity={occ.seatCapacity > 0} />
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Busiest meeting rooms" description={`Booked hours ÷ ${OPEN_HOURS_PER_DAY} open hours a day, ${formatMonth(month)}.`}>
          {rm.rows.length ? (
            <HBars
              caption="Meeting room utilisation"
              max={100}
              format={(n) => `${Math.round(n)}%`}
              rows={rm.rows.slice(0, 8).map((r) => ({
                label: r.space.name,
                sub: r.propertyName,
                value: r.utilisation,
                tip: `${hrs(r.totalHours)} in ${r.bookings} bookings`,
              }))}
            />
          ) : (
            <Empty>No meeting rooms.</Empty>
          )}
        </Section>
        <Section title="Top startups by meeting room hours" description={formatMonth(month)}>
          {rm.topStartups.length ? (
            <HBars
              caption="Meeting room hours by startup"
              format={hrs}
              rows={rm.topStartups.map((s) => ({ label: s.name, value: s.hours, tip: `${s.bookings} bookings · billed ${inr(s.billed)}` }))}
            />
          ) : (
            <Empty>No startup bookings this month.</Empty>
          )}
        </Section>
      </div>
    </>
  );
}

function RevenueChart({ tr }: { tr: ReturnType<typeof trend> }) {
  return (
    <BarTrend
      caption="Billable revenue by month"
      format={inrShort}
      series={[
        { key: "rent", label: "Seat rent", color: SERIES.blue },
        { key: "usage", label: "Meeting rooms (startups)", color: SERIES.orange },
        { key: "outside", label: "Outside parties", color: SERIES.aqua },
      ]}
      data={tr.map((t) => ({ label: shortMonth(t.month), values: { rent: t.rent, usage: t.usage, outside: t.outside } }))}
    />
  );
}

function OccupancyChart({ tr, hasCapacity }: { tr: ReturnType<typeof trend>; hasCapacity: boolean }) {
  return hasCapacity ? (
    <BarTrend
      caption="Average seat occupancy by month"
      max={100}
      format={(n) => `${Math.round(n)}%`}
      series={[{ key: "v", label: "Occupancy", color: SERIES.blue }]}
      data={tr.map((t) => ({ label: shortMonth(t.month), values: { v: t.occupancyAvg ?? 0 }, note: `${Math.round(t.seatsAvg)} seats on average` }))}
    />
  ) : (
    <BarTrend
      caption="Average seats occupied by month"
      format={(n) => `${Math.round(n)}`}
      series={[{ key: "v", label: "Seats", color: SERIES.blue }]}
      data={tr.map((t) => ({ label: shortMonth(t.month), values: { v: t.seatsAvg } }))}
    />
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

// ---------------------------------------------------------------------------

function Occupancy({ data, month }: { data: ReportData; month: string }) {
  const occ = occupancy(data, month);
  const tr = trend(data);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Occupancy now" value={occ.occupancyNow == null ? "—" : pctText(occ.occupancyNow)} hint={`on ${ddmmyyyy(occ.referenceDay)}`} tone="primary" />
        <StatCard label="Seats occupied" value={occ.seatsNow} hint={occ.seatCapacity ? `of ${occ.seatCapacity} with units set` : "set units for capacity"} />
        <StatCard label="Average this month" value={occ.occupancyAvg == null ? `${Math.round(occ.seatsAvg)} seats` : pctText(occ.occupancyAvg)} hint="seat-days ÷ capacity" />
        <StatCard label="Vacancy loss" value={inr(occ.vacancyLoss)} hint={`rent ${inr(occ.rentBilled)} of ${inr(occ.rentPotential)} possible`} tone="accent" />
      </div>
      {occ.untrackedPlans > 0 && <UnitsHint />}
      <Section title="Seat plans" description="Units allotted now and on average this month, and the rent they bring in.">
        {occ.rows.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Property</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">Allotted now</TableHead>
                <TableHead className="text-right">Vacant</TableHead>
                <TableHead className="text-right">Occupancy</TableHead>
                <TableHead className="text-right">Avg this month</TableHead>
                <TableHead className="text-right">Startups</TableHead>
                <TableHead className="text-right">Rent</TableHead>
                <TableHead className="text-right">Vacancy loss</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {occ.rows.map((r) => (
                <TableRow key={r.plan.id}>
                  <TableCell className="text-muted-foreground">{r.propertyName}</TableCell>
                  <TableCell className="font-semibold">
                    {r.plan.name}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {r.plan.seats} seat{r.plan.seats === 1 ? "" : "s"} each · {inr(Number(r.plan.monthly_price))}/month
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.unitsTotal ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.unitsNow}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.unitsTotal == null ? "—" : Math.max(r.unitsTotal - r.unitsNow, 0)}</TableCell>
                  <TableCell className="text-right">
                    <Meter value={r.occupancyNow} label="Occupancy now" />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.occupancyAvg == null ? r.unitsAvg.toFixed(1) : pctText(r.occupancyAvg)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.startups}</TableCell>
                  <TableCell className="text-right tabular-nums">{inr(r.rentBilled)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.vacancyLoss == null ? "—" : inr(r.vacancyLoss)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="font-semibold">
                  Total · {occ.seatsNow} seats occupied
                </TableCell>
                <TableCell colSpan={2} />
                <TableCell className="text-right">
                  <Meter value={occ.occupancyNow} label="Occupancy now" />
                </TableCell>
                <TableCell className="text-right tabular-nums">{occ.occupancyAvg == null ? "—" : pctText(occ.occupancyAvg)}</TableCell>
                <TableCell />
                <TableCell className="text-right font-semibold tabular-nums">{inr(occ.rentBilled)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{inr(occ.vacancyLoss)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        ) : (
          <Empty>No seat plans yet. Add them under Properties &amp; pricing.</Empty>
        )}
      </Section>
      <Section title="Last 12 months">
        <OccupancyChart tr={tr} hasCapacity={occ.seatCapacity > 0} />
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------

function Rooms({ data, month }: { data: ReportData; month: string }) {
  const rm = rooms(data, month);
  const hourCols = Array.from({ length: OPEN_HOURS_PER_DAY }, (_, i) => {
    const h = DAY_START_HOUR + i;
    return `${h % 12 || 12}${h < 12 ? "a" : "p"}`;
  });
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Utilisation" value={rm.utilisation == null ? "—" : pctText(rm.utilisation)} hint={`${hrs(rm.totalHours)} of ${hrs(rm.openHours)} open`} tone="primary" />
        <StatCard label="Bookings" value={rm.bookings} hint={(Object.keys(WHO_LABEL) as (keyof typeof WHO_LABEL)[]).map((k) => `${WHO_LABEL[k]} ${hrs(rm.hours[k])}`).join(" · ")} />
        <StatCard label="Billed" value={inr(rm.billed)} hint={`startups ${inr(rm.billedStartups)} · outside ${inr(rm.billedOutside)}`} tone="accent" />
        <StatCard label="Free credits used" value={inr(rm.freeValue)} hint="value of included hours" />
      </div>
      <Section title="By room" description={`Open ${OPEN_HOURS_PER_DAY} hours a day (${DAY_START_HOUR}:00–${DAY_START_HOUR + OPEN_HOURS_PER_DAY}:00), every day of the month.`}>
        {rm.rows.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Room</TableHead>
                <TableHead className="text-right">Bookings</TableHead>
                <TableHead className="text-right">Startups</TableHead>
                <TableHead className="text-right">Org team</TableHead>
                <TableHead className="text-right">Outside</TableHead>
                <TableHead className="text-right">Total hours</TableHead>
                <TableHead className="text-right">Utilisation</TableHead>
                <TableHead className="text-right">Billed</TableHead>
                <TableHead className="text-right">Free value used</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rm.rows.map((r) => (
                <TableRow key={r.space.id}>
                  <TableCell className="font-semibold">
                    {r.space.name}
                    <span className="block text-xs font-normal text-muted-foreground">{r.propertyName}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.bookings}</TableCell>
                  <TableCell className="text-right tabular-nums">{hrs(r.hours.startup)}</TableCell>
                  <TableCell className="text-right tabular-nums">{hrs(r.hours.org)}</TableCell>
                  <TableCell className="text-right tabular-nums">{hrs(r.hours.outside)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{hrs(r.totalHours)}</TableCell>
                  <TableCell className="text-right">
                    <Meter value={r.utilisation} label="Utilisation" />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{inr(r.billed)}</TableCell>
                  <TableCell className="text-right tabular-nums">{inr(r.freeValue)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Empty>No meeting rooms.</Empty>
        )}
      </Section>
      <Section title="Peak hours" description="Booked room-hours by weekday and hour, all rooms. Darker is busier.">
        <Heatmap rows={WEEKDAYS} cols={hourCols} values={rm.heat} format={(n) => (n > 0 ? `${hrs(n)} booked` : "no bookings")} caption="Booked hours by weekday and hour" />
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------

async function Startups({ data, month }: { data: ReportData; month: string }) {
  const rows = await startupRows(data, month);
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active startups" value={rows.length} hint={formatMonth(month)} tone="primary" />
        <StatCard label="Seats" value={sum((r) => r.seats)} />
        <StatCard label="Free credits used" value={`${formatCredits(sum((r) => r.creditsUsed - r.creditsBeyond))} of ${formatCredits(sum((r) => r.freeCredits))}`} />
        <StatCard label="Billable" value={inr(sum((r) => r.total))} hint={`rent ${inr(sum((r) => r.rent))} · rooms ${inr(sum((r) => r.usageBilled))}`} tone="accent" />
      </div>
      <Section title="Per startup" description="Seats now, this month's rent, free meeting-room credits and what was used beyond them.">
        {rows.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Startup</TableHead>
                <TableHead className="text-right">Seats</TableHead>
                <TableHead className="text-right">Rent</TableHead>
                <TableHead className="text-right">Free credits</TableHead>
                <TableHead className="text-right">Used</TableHead>
                <TableHead className="text-right">Free used</TableHead>
                <TableHead className="text-right">Beyond free</TableHead>
                <TableHead className="text-right">Room hours</TableHead>
                <TableHead className="text-right">Rooms billed</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const freeUsed = r.creditsUsed - r.creditsBeyond;
                const share = r.freeCredits > 0 ? (freeUsed / r.freeCredits) * 100 : null;
                return (
                  <TableRow key={r.startup.id}>
                    <TableCell className="font-semibold">
                      <Link href={`/admin/startups/${r.startup.id}`} className="hover:underline">
                        {r.startup.name}
                      </Link>
                      {r.startup.tenant_code && <span className="block text-xs font-normal text-muted-foreground">{r.startup.tenant_code}</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.seats}</TableCell>
                    <TableCell className="text-right tabular-nums">{inr(r.rent)}</TableCell>
                    <TableCell className="text-right tabular-nums" title={r.freeExpected ? "Expected: posted on the month's first booking" : undefined}>
                      {formatCredits(r.freeCredits)}
                      {r.freeExpected && <span className="text-muted-foreground">*</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatCredits(r.creditsUsed)}</TableCell>
                    <TableCell className="text-right">
                      <Meter value={share} label="Share of free credits used" />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.creditsBeyond ? <Badge variant="accent">{formatCredits(r.creditsBeyond)}</Badge> : "0"}</TableCell>
                    <TableCell className="text-right tabular-nums">{hrs(r.roomHours)}</TableCell>
                    <TableCell className="text-right tabular-nums">{inr(r.usageBilled)}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{inr(r.total)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <Empty>No startups active this month.</Empty>
        )}
        {rows.some((r) => r.freeExpected) && (
          <p className="mt-3 text-xs text-muted-foreground">* Expected free credits: they are posted when the startup makes its first booking of the month.</p>
        )}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------

function Revenue({ data, month }: { data: ReportData; month: string }) {
  const tr = trend(data);
  const total = (f: (t: (typeof tr)[number]) => number) => tr.reduce((s, t) => s + f(t), 0);
  const cur = tr.at(-1)!;
  const allProps = !data.propertyId;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={`Billable · ${formatMonth(month)}`} value={inr(cur.total)} tone="primary" />
        <StatCard label="Last 12 months" value={inrShort(total((t) => t.total))} hint={`seat rent ${inrShort(total((t) => t.rent))}`} />
        <StatCard label="Meeting rooms · 12 months" value={inrShort(total((t) => t.usage + t.outside))} hint={`outside parties ${inrShort(total((t) => t.outside))}`} />
        {allProps ? (
          <StatCard label="Invoiced · this month" value={inr(cur.invoicedIssued)} hint={cur.invoicedDraft ? `${inr(cur.invoicedDraft)} still in drafts` : "issued invoices"} tone="accent" />
        ) : (
          <StatCard label="Invoiced" value="—" hint="invoices cover all properties" />
        )}
      </div>
      <Section title="By month" description="What the month's activity is worth, and what has been invoiced.">
        <RevenueChart tr={tr} />
        <Table className="mt-6">
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Seat rent</TableHead>
              <TableHead className="text-right">Meeting rooms</TableHead>
              <TableHead className="text-right">Outside parties</TableHead>
              <TableHead className="text-right">Billable</TableHead>
              {allProps && <TableHead className="text-right">Invoiced (issued)</TableHead>}
              {allProps && <TableHead className="text-right">In drafts</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...tr].reverse().map((t) => (
              <TableRow key={t.month}>
                <TableCell className="font-semibold">{formatMonth(t.month)}</TableCell>
                <TableCell className="text-right tabular-nums">{inr(t.rent)}</TableCell>
                <TableCell className="text-right tabular-nums">{inr(t.usage)}</TableCell>
                <TableCell className="text-right tabular-nums">{inr(t.outside)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{inr(t.total)}</TableCell>
                {allProps && <TableCell className="text-right tabular-nums">{inr(t.invoicedIssued)}</TableCell>}
                {allProps && <TableCell className="text-right tabular-nums text-muted-foreground">{inr(t.invoicedDraft)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="font-semibold">12 months</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{inr(total((t) => t.rent))}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{inr(total((t) => t.usage))}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{inr(total((t) => t.outside))}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{inr(total((t) => t.total))}</TableCell>
              {allProps && <TableCell className="text-right font-semibold tabular-nums">{inr(total((t) => t.invoicedIssued))}</TableCell>}
              {allProps && <TableCell className="text-right tabular-nums">{inr(total((t) => t.invoicedDraft))}</TableCell>}
            </TableRow>
          </TableFooter>
        </Table>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------

function Contracts({ data }: { data: ReportData }) {
  const ct = contracts(data);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Ending in 90 days" value={ct.endingSoon.length} tone="primary" />
        <StatCard label="Ended, still holding seats" value={ct.ended.length} hint="rent keeps running" tone={ct.ended.length ? "accent" : undefined} />
        <StatCard label="Current, no seats" value={ct.noSeats.length} hint="free credits from tier" />
        <StatCard label="Missing billing details" value={ct.missingBilling.length} hint="needed on invoices" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Contracts ending in the next 90 days">
          <StartupList
            rows={ct.endingSoon.map((s) => ({ id: s.id, name: s.name, detail: `ends ${ddmmyyyy(s.contract_end)} · ${s.daysLeft} days left` }))}
            empty="None in the next 90 days."
          />
        </Section>
        <Section title="Contract ended, seats still allotted" description="End the allotment on the startup's page, or extend the contract.">
          <StartupList
            rows={ct.ended.map((s) => ({ id: s.id, name: s.name, detail: `ended ${ddmmyyyy(s.contract_end)} · ${s.seatsHeld} unit(s) held` }))}
            empty="None."
          />
        </Section>
        <Section title="Current startups with no seats">
          <StartupList rows={ct.noSeats.map((s) => ({ id: s.id, name: s.name, detail: `contract to ${ddmmyyyy(s.contract_end)}` }))} empty="Every current startup has seats." />
        </Section>
        <Section title="Missing billing details">
          <StartupList rows={ct.missingBilling.map((s) => ({ id: s.id, name: s.name, detail: `missing ${s.missing.join(", ")}` }))} empty="All complete." />
        </Section>
      </div>
    </>
  );
}

function StartupList({ rows, empty }: { rows: { id: string; name: string; detail: string }[]; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y rounded-md border">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
          <Link href={`/admin/startups/${r.id}`} className="font-semibold hover:underline">
            {r.name}
          </Link>
          <span className="text-right text-muted-foreground">{r.detail}</span>
        </li>
      ))}
    </ul>
  );
}
