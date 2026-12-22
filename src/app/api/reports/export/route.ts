import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth/session";
import { parseMonthParam } from "@/components/billing/month-nav";
import {
  contracts,
  loadReportData,
  occupancy,
  REPORT_TAB_LABEL,
  REPORT_TABS,
  rooms,
  startupRows,
  trend,
  WEEKDAYS,
  type ReportTab,
} from "@/lib/reports";
import { DAY_START_HOUR } from "@/lib/domain";
import { addMonths, ddmmyyyy, formatMonth } from "@/lib/utils";
import { buildXlsx, xlsxResponse, type Cell } from "@/lib/xlsx";

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);

/** Each report tab as an Excel sheet, for the month (and property) chosen. */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (profile?.role !== "ADMIN" || !profile.is_active) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }
  const sp = request.nextUrl.searchParams;
  const tab = sp.get("tab") as ReportTab;
  if (!REPORT_TABS.includes(tab)) return NextResponse.json({ error: "unknown report" }, { status: 400 });
  const month = parseMonthParam(sp.get("month") ?? undefined);
  const propertyId = /^[0-9a-f-]{36}$/.test(sp.get("property") ?? "") ? sp.get("property") : null;
  const trendTab = tab === "overview" || tab === "revenue";
  const data = await loadReportData(trendTab ? addMonths(month, -11) : month, month, propertyId);
  const propName = data.properties.find((p) => p.id === propertyId)?.name;

  let header: string[] = [];
  let rows: Cell[][] = [];

  if (tab === "occupancy") {
    const occ = occupancy(data, month);
    header = ["Property", "Seat plan", "Seats per unit", "Price per month (INR)", "Units in building", "Allotted now", "Vacant",
      "Occupancy now %", "Average units this month", "Average occupancy %", "Startups", "Rent this month (INR)", "Possible rent (INR)", "Vacancy loss (INR)"];
    rows = occ.rows.map((r) => [
      r.propertyName, r.plan.name, r.plan.seats, Number(r.plan.monthly_price), r.unitsTotal, r.unitsNow,
      r.unitsTotal == null ? null : Math.max(r.unitsTotal - r.unitsNow, 0), r1(r.occupancyNow), r2(r.unitsAvg), r1(r.occupancyAvg),
      r.startups, r.rentBilled, r.rentPotential, r.vacancyLoss,
    ]);
    rows.push(["Total", "", null, null, null, null, null, r1(occ.occupancyNow), null, r1(occ.occupancyAvg), null, occ.rentBilled, occ.rentPotential, occ.vacancyLoss]);
  } else if (tab === "rooms") {
    const rm = rooms(data, month);
    header = ["Room", "Property", "Bookings", "Startup hours", "Organisation hours", "Outside hours", "Total hours", "Open hours",
      "Utilisation %", "Billed (INR)", "Free credits used (INR)"];
    rows = rm.rows.map((r) => [
      r.space.name, r.propertyName, r.bookings, r2(r.hours.startup), r2(r.hours.org), r2(r.hours.outside), r2(r.totalHours),
      r.openHours, r1(r.utilisation), r2(r.billed), r2(r.freeValue),
    ]);
    rows.push([], ["Booked hours by weekday and hour"], ["Day", ...rm.heat[0]!.map((_, i) => `${DAY_START_HOUR + i}:00`)]);
    rm.heat.forEach((line, i) => rows.push([WEEKDAYS[i], ...line.map(r2)]));
  } else if (tab === "startups") {
    const list = await startupRows(data, month);
    header = ["Startup", "Tenant code", "Seats", "Rent (INR)", "Free credits", "Free credits expected (not yet posted)", "Credits used",
      "Credits beyond free", "Room hours", "Bookings", "Rooms billed (INR)", "Total billable (INR)"];
    rows = list.map((r) => [
      r.startup.name, r.startup.tenant_code, r.seats, r.rent, r.freeCredits, r.freeExpected ? "Yes" : "No", r.creditsUsed,
      r.creditsBeyond, r2(r.roomHours), r.bookings, r2(r.usageBilled), r2(r.total),
    ]);
  } else if (tab === "revenue" || tab === "overview") {
    const tr = trend(data);
    header = ["Month", "Seat rent (INR)", "Meeting rooms, startups (INR)", "Outside parties (INR)", "Billable (INR)",
      "Invoiced, issued (INR)", "In draft invoices (INR)", "Average seats occupied", "Average occupancy %", "Room hours", "Room utilisation %"];
    rows = tr.map((t) => [
      formatMonth(t.month), t.rent, r2(t.usage), r2(t.outside), r2(t.total),
      propertyId ? null : t.invoicedIssued, propertyId ? null : t.invoicedDraft, r2(t.seatsAvg), r1(t.occupancyAvg), r2(t.roomHours), r1(t.roomUtilisation),
    ]);
  } else {
    const ct = contracts(data);
    header = ["Check", "Startup", "Tenant code", "Contract start", "Contract end", "Detail"];
    rows = [
      ...ct.endingSoon.map((s) => ["Ending in 90 days", s.name, s.tenant_code, ddmmyyyy(s.contract_start), ddmmyyyy(s.contract_end), `${s.daysLeft} days left`]),
      ...ct.ended.map((s) => ["Ended, still holding seats", s.name, s.tenant_code, ddmmyyyy(s.contract_start), ddmmyyyy(s.contract_end), `${s.seatsHeld} unit(s) held`]),
      ...ct.noSeats.map((s) => ["Current, no seats", s.name, s.tenant_code, ddmmyyyy(s.contract_start), ddmmyyyy(s.contract_end), ""]),
      ...ct.missingBilling.map((s) => ["Missing billing details", s.name, s.tenant_code, ddmmyyyy(s.contract_start), ddmmyyyy(s.contract_end), s.missing.join(", ")]),
    ];
  }

  const ym = month.slice(0, 7);
  const slug = profile.organization?.slug ?? "miyeespace";
  const scope = propName ? `-${propName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : "";
  const sheet = `${REPORT_TAB_LABEL[tab]} ${ym}`.slice(0, 31);
  return xlsxResponse(buildXlsx(sheet, header, rows), `${slug}-report-${tab}${scope}-${ym}.xlsx`);
}
