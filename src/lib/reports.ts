import "server-only";
import { createClient } from "@/lib/supabase/server";
import { DAY_END_HOUR, DAY_START_HOUR } from "@/lib/domain";
import { addDays, addMonths, IST, todayIST } from "@/lib/utils";
import type { Tables } from "@/types/database.types";

/**
 * MIS reports for an organisation admin. Everything is read through RLS
 * (the admin sees their own organisation only) and worked out here, so the
 * numbers match the invoices and the room-usage page:
 *  - seat rent is prorated by days, rounded per allotment (as on invoices);
 *  - meeting-room money counts only what is billed: credits beyond the free
 *    ones × the booking's rate, and outside-party bookings in full;
 *  - only confirmed bookings count (awaiting approval, rejected and cancelled don't).
 */

export const REPORT_TABS = ["overview", "occupancy", "rooms", "startups", "revenue", "contracts"] as const;
export type ReportTab = (typeof REPORT_TABS)[number];
export const REPORT_TAB_LABEL: Record<ReportTab, string> = {
  overview: "Overview",
  occupancy: "Seat occupancy",
  rooms: "Meeting rooms",
  startups: "Startups",
  revenue: "Revenue",
  contracts: "Contracts & data",
};

const CONFIRMED = ["AUTO_APPROVED", "APPROVED"] as const;
export const OPEN_HOURS_PER_DAY = DAY_END_HOUR - DAY_START_HOUR;
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export type MonthInfo = { month: string; end: string; days: number };
export function monthInfo(month: string): MonthInfo {
  const end = addDays(addMonths(month, 1), -1);
  return { month, end, days: Number(end.slice(8, 10)) };
}
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** Days an allotment [start, end] (end null = open) overlaps [from, to], inclusive. */
export function overlapDays(start: string, end: string | null, from: string, to: string): number {
  const a = start > from ? start : from;
  const b = end && end < to ? end : to;
  return a > b ? 0 : dayDiff(a, b) + 1;
}
const pct = (num: number, den: number) => (den > 0 ? (num / den) * 100 : null);
const istParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});
function ist(iso: string) {
  const p = Object.fromEntries(istParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return {
    month: `${p.year}-${p.month}-01`,
    weekday: WEEKDAYS.indexOf(p.weekday as (typeof WEEKDAYS)[number]),
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

type Plan = Tables<"seat_plans">;
type Allotment = Pick<Tables<"allotments">, "id" | "startup_id" | "seat_plan_id" | "quantity" | "monthly_price" | "start_date" | "end_date">;
type Space = Pick<Tables<"spaces">, "id" | "name" | "property_id" | "category" | "is_bookable" | "is_active" | "capacity">;
type Booking = Pick<
  Tables<"bookings">,
  "id" | "space_id" | "startup_id" | "external_name" | "starts_at" | "ends_at" | "credits_used" | "overage_credits" | "rate_per_credit" | "amount"
>;
type Startup = Pick<
  Tables<"startups">,
  "id" | "name" | "tier" | "contract_start" | "contract_end" | "tenant_code" | "legal_name" | "billing_address" | "billing_email"
>;
type Ledger = Pick<Tables<"credit_ledger">, "startup_id" | "amount" | "type" | "period_month">;
type Invoice = Pick<Tables<"invoices">, "startup_id" | "invoice_type" | "service_month" | "status" | "total" | "net_amount">;

export type ReportData = {
  from: string;
  to: string;
  propertyId: string | null;
  properties: Tables<"properties">[];
  plans: Plan[];
  allotments: Allotment[];
  spaces: Space[];
  bookings: Booking[];
  startups: Startup[];
  ledger: Ledger[];
  invoices: Invoice[];
};

/** Supabase returns at most 1,000 rows a request; page through bigger sets. */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** Everything needed for the months `from`..`to` (first days of months), optionally one property. */
export async function loadReportData(from: string, to: string, propertyId: string | null): Promise<ReportData> {
  const supabase = await createClient();
  const toEnd = monthInfo(to).end;
  const startISO = new Date(`${from}T00:00:00+05:30`).toISOString();
  const endISO = new Date(`${addMonths(to, 1)}T00:00:00+05:30`).toISOString();

  const [properties, plans, allotments, spaces, bookings, startups, ledger, invoices] = await Promise.all([
    all<Tables<"properties">>((a, b) => supabase.from("properties").select("*").order("name").range(a, b)),
    all<Plan>((a, b) => supabase.from("seat_plans").select("*").order("name").range(a, b)),
    all<Allotment>((a, b) =>
      supabase
        .from("allotments")
        .select("id, startup_id, seat_plan_id, quantity, monthly_price, start_date, end_date")
        .lte("start_date", toEnd)
        .or(`end_date.is.null,end_date.gte.${from}`)
        .order("start_date")
        .range(a, b),
    ),
    all<Space>((a, b) =>
      supabase.from("spaces").select("id, name, property_id, category, is_bookable, is_active, capacity").order("name").range(a, b),
    ),
    all<Booking>((a, b) =>
      supabase
        .from("bookings")
        .select("id, space_id, startup_id, external_name, starts_at, ends_at, credits_used, overage_credits, rate_per_credit, amount")
        .in("status", [...CONFIRMED])
        .gte("starts_at", startISO)
        .lt("starts_at", endISO)
        .order("starts_at")
        .range(a, b),
    ),
    all<Startup>((a, b) =>
      supabase
        .from("startups")
        .select("id, name, tier, contract_start, contract_end, tenant_code, legal_name, billing_address, billing_email")
        .order("name")
        .range(a, b),
    ),
    all<Ledger>((a, b) =>
      supabase.from("credit_ledger").select("startup_id, amount, type, period_month").gte("period_month", from).lte("period_month", to).range(a, b),
    ),
    all<Invoice>((a, b) =>
      supabase
        .from("invoices")
        .select("startup_id, invoice_type, service_month, status, total, net_amount")
        .gte("service_month", from)
        .lte("service_month", to)
        .range(a, b),
    ),
  ]);

  // One property: keep its plans, their allotments, its rooms and their bookings.
  const keepPlan = (p: Plan) => !propertyId || p.property_id === propertyId;
  const keptPlans = plans.filter(keepPlan);
  const planIds = new Set(keptPlans.map((p) => p.id));
  const keptSpaces = spaces.filter((s) => !propertyId || s.property_id === propertyId);
  const spaceIds = new Set(keptSpaces.map((s) => s.id));
  return {
    from,
    to,
    propertyId,
    properties,
    plans: keptPlans,
    allotments: allotments.filter((a) => planIds.has(a.seat_plan_id)),
    spaces: keptSpaces,
    bookings: bookings.filter((b) => spaceIds.has(b.space_id)),
    startups,
    ledger,
    invoices,
  };
}

// ---------------------------------------------------------------------------
// Seat occupancy and rent
// ---------------------------------------------------------------------------

export type PlanOccupancy = {
  plan: Plan;
  propertyName: string;
  unitsTotal: number | null;
  /** Units allotted on the reference day (month end, or today in the current month). */
  unitsNow: number;
  /** Average units allotted over the month (unit-days ÷ days). */
  unitsAvg: number;
  seatsNow: number;
  seatsAvg: number;
  seatCapacity: number | null;
  occupancyNow: number | null;
  occupancyAvg: number | null;
  rentBilled: number;
  rentPotential: number | null;
  vacancyLoss: number | null;
  startups: number;
};

export type OccupancySummary = {
  rows: PlanOccupancy[];
  seatsNow: number;
  seatsAvg: number;
  /** Seats in plans whose units are set; occupancy % is over these only. */
  seatCapacity: number;
  seatsNowTracked: number;
  seatsAvgTracked: number;
  occupancyNow: number | null;
  occupancyAvg: number | null;
  rentBilled: number;
  rentPotential: number;
  vacancyLoss: number;
  untrackedPlans: number;
  referenceDay: string;
};

/** Rent for one allotment in a month, the same way the invoice does it. */
export function allotmentRent(a: Allotment, m: MonthInfo): number {
  const days = overlapDays(a.start_date, a.end_date, m.month, m.end);
  if (days === 0) return 0;
  return Math.round(a.quantity * Number(a.monthly_price) * (days >= m.days ? 1 : days / m.days));
}

export function occupancy(d: ReportData, month: string): OccupancySummary {
  const m = monthInfo(month);
  const today = todayIST();
  const ref = today >= m.month && today <= m.end ? today : m.end;
  const propName = new Map(d.properties.map((p) => [p.id, p.name]));

  const rows: PlanOccupancy[] = d.plans
    .map((plan) => {
      const mine = d.allotments.filter((a) => a.seat_plan_id === plan.id);
      const unitDays = mine.reduce((s, a) => s + a.quantity * overlapDays(a.start_date, a.end_date, m.month, m.end), 0);
      const unitsNow = mine.filter((a) => overlapDays(a.start_date, a.end_date, ref, ref) > 0).reduce((s, a) => s + a.quantity, 0);
      const unitsAvg = unitDays / m.days;
      const rentBilled = mine.reduce((s, a) => s + allotmentRent(a, m), 0);
      const unitsTotal = plan.units_total;
      const seatCapacity = unitsTotal == null ? null : unitsTotal * plan.seats;
      const rentPotential = unitsTotal == null ? null : unitsTotal * Number(plan.monthly_price);
      return {
        plan,
        propertyName: propName.get(plan.property_id) ?? "",
        unitsTotal,
        unitsNow,
        unitsAvg,
        seatsNow: unitsNow * plan.seats,
        seatsAvg: unitsAvg * plan.seats,
        seatCapacity,
        occupancyNow: unitsTotal == null ? null : pct(unitsNow, unitsTotal),
        occupancyAvg: unitsTotal == null ? null : pct(unitsAvg, unitsTotal),
        rentBilled,
        rentPotential,
        vacancyLoss: rentPotential == null ? null : Math.max(rentPotential - rentBilled, 0),
        startups: new Set(mine.filter((a) => overlapDays(a.start_date, a.end_date, m.month, m.end) > 0).map((a) => a.startup_id)).size,
      };
    })
    .filter((r) => r.plan.is_active || r.unitsAvg > 0 || r.rentBilled > 0)
    .sort((a, b) => a.propertyName.localeCompare(b.propertyName) || a.plan.name.localeCompare(b.plan.name));

  const tracked = rows.filter((r) => r.seatCapacity != null);
  const sum = (xs: PlanOccupancy[], f: (r: PlanOccupancy) => number) => xs.reduce((s, r) => s + f(r), 0);
  const seatCapacity = sum(tracked, (r) => r.seatCapacity ?? 0);
  const seatsNowTracked = sum(tracked, (r) => r.seatsNow);
  const seatsAvgTracked = sum(tracked, (r) => r.seatsAvg);
  return {
    rows,
    seatsNow: sum(rows, (r) => r.seatsNow),
    seatsAvg: sum(rows, (r) => r.seatsAvg),
    seatCapacity,
    seatsNowTracked,
    seatsAvgTracked,
    occupancyNow: pct(seatsNowTracked, seatCapacity),
    occupancyAvg: pct(seatsAvgTracked, seatCapacity),
    rentBilled: sum(rows, (r) => r.rentBilled),
    rentPotential: sum(tracked, (r) => r.rentPotential ?? 0),
    vacancyLoss: sum(tracked, (r) => r.vacancyLoss ?? 0),
    untrackedPlans: rows.length - tracked.length,
    referenceDay: ref,
  };
}

// ---------------------------------------------------------------------------
// Meeting rooms
// ---------------------------------------------------------------------------

export type Who = "startup" | "org" | "outside";
export const WHO_LABEL: Record<Who, string> = { startup: "Startups", org: "Organisation team", outside: "Outside parties" };
export const whoOf = (b: Pick<Booking, "startup_id" | "external_name">): Who =>
  b.external_name ? "outside" : b.startup_id ? "startup" : "org";
const hoursOf = (b: Pick<Booking, "starts_at" | "ends_at">) =>
  b.starts_at && b.ends_at ? (Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 3_600_000 : 0;
/** ₹ billed for a booking: credits beyond the free ones, or an outside booking in full. */
export const billedOf = (b: Booking) =>
  b.external_name ? Number(b.amount) : b.startup_id ? Number(b.overage_credits) * Number(b.rate_per_credit) : 0;
/** ₹ value of the free credits a startup booking used. */
const freeValueOf = (b: Booking) =>
  b.startup_id ? (Number(b.credits_used) - Number(b.overage_credits)) * Number(b.rate_per_credit) : 0;

export type RoomRow = {
  space: Space;
  propertyName: string;
  bookings: number;
  hours: Record<Who, number>;
  totalHours: number;
  openHours: number;
  utilisation: number;
  billed: number;
  freeValue: number;
};

export type RoomsSummary = {
  rows: RoomRow[];
  bookings: number;
  hours: Record<Who, number>;
  totalHours: number;
  openHours: number;
  utilisation: number | null;
  billed: number;
  billedOutside: number;
  billedStartups: number;
  freeValue: number;
  /** Booked hours by weekday (Mon=0) and hour of day (DAY_START_HOUR..). */
  heat: number[][];
  topStartups: { id: string; name: string; hours: number; bookings: number; billed: number }[];
};

export function rooms(d: ReportData, month: string): RoomsSummary {
  const m = monthInfo(month);
  const propName = new Map(d.properties.map((p) => [p.id, p.name]));
  const startupName = new Map(d.startups.map((s) => [s.id, s.name]));
  const inMonth = d.bookings.filter((b) => b.starts_at && ist(b.starts_at).month === m.month);
  const openHours = OPEN_HOURS_PER_DAY * m.days;
  const zero = (): Record<Who, number> => ({ startup: 0, org: 0, outside: 0 });

  const rows: RoomRow[] = d.spaces
    .filter((s) => s.is_bookable && (s.is_active || inMonth.some((b) => b.space_id === s.id)))
    .map((space) => {
      const mine = inMonth.filter((b) => b.space_id === space.id);
      const hours = zero();
      for (const b of mine) hours[whoOf(b)] += hoursOf(b);
      const totalHours = hours.startup + hours.org + hours.outside;
      return {
        space,
        propertyName: propName.get(space.property_id) ?? "",
        bookings: mine.length,
        hours,
        totalHours,
        openHours,
        utilisation: (totalHours / openHours) * 100,
        billed: mine.reduce((s, b) => s + billedOf(b), 0),
        freeValue: mine.reduce((s, b) => s + freeValueOf(b), 0),
      };
    })
    .sort((a, b) => b.utilisation - a.utilisation || a.space.name.localeCompare(b.space.name));

  // Heat map: booked minutes spread over the hour slots they cover.
  const hoursInDay = OPEN_HOURS_PER_DAY;
  const heat = WEEKDAYS.map(() => Array.from({ length: hoursInDay }, () => 0));
  for (const b of inMonth) {
    if (!b.starts_at || !b.ends_at) continue;
    const s = ist(b.starts_at);
    const startMin = s.minutes;
    const endMin = startMin + hoursOf(b) * 60;
    for (let h = 0; h < hoursInDay; h++) {
      const slotA = (DAY_START_HOUR + h) * 60;
      const overlap = Math.min(endMin, slotA + 60) - Math.max(startMin, slotA);
      if (overlap > 0) heat[s.weekday]![h]! += overlap / 60;
    }
  }

  const byStartup = new Map<string, { hours: number; bookings: number; billed: number }>();
  for (const b of inMonth) {
    if (!b.startup_id) continue;
    const e = byStartup.get(b.startup_id) ?? { hours: 0, bookings: 0, billed: 0 };
    e.hours += hoursOf(b);
    e.bookings += 1;
    e.billed += billedOf(b);
    byStartup.set(b.startup_id, e);
  }

  const hours = zero();
  for (const r of rows) for (const k of Object.keys(hours) as Who[]) hours[k] += r.hours[k];
  const totalHours = hours.startup + hours.org + hours.outside;
  const totalOpen = rows.length * openHours;
  return {
    rows,
    bookings: rows.reduce((s, r) => s + r.bookings, 0),
    hours,
    totalHours,
    openHours: totalOpen,
    utilisation: pct(totalHours, totalOpen),
    billed: rows.reduce((s, r) => s + r.billed, 0),
    billedOutside: inMonth.filter((b) => b.external_name).reduce((s, b) => s + billedOf(b), 0),
    billedStartups: inMonth.filter((b) => b.startup_id).reduce((s, b) => s + billedOf(b), 0),
    freeValue: rows.reduce((s, r) => s + r.freeValue, 0),
    heat,
    topStartups: [...byStartup.entries()]
      .map(([id, e]) => ({ id, name: startupName.get(id) ?? "Startup", ...e }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 10),
  };
}

// ---------------------------------------------------------------------------
// Startups: seats, rent, free credits and usage per startup
// ---------------------------------------------------------------------------

export type StartupRow = {
  startup: Startup;
  seats: number;
  rent: number;
  freeCredits: number;
  /** True when the month's free credits haven't been posted yet (no booking), so they're the expected amount. */
  freeExpected: boolean;
  creditsUsed: number;
  creditsBeyond: number;
  usageBilled: number;
  roomHours: number;
  bookings: number;
  total: number;
};

export async function startupRows(d: ReportData, month: string): Promise<StartupRow[]> {
  const m = monthInfo(month);
  const today = todayIST();
  const ref = today >= m.month && today <= m.end ? today : m.end;
  const planById = new Map(d.plans.map((p) => [p.id, p]));
  const inMonth = d.bookings.filter((b) => b.starts_at && b.startup_id && ist(b.starts_at).month === m.month);

  const active = d.startups.filter(
    (s) =>
      (s.contract_start <= m.end && s.contract_end >= m.month) ||
      d.allotments.some((a) => a.startup_id === s.id && overlapDays(a.start_date, a.end_date, m.month, m.end) > 0) ||
      inMonth.some((b) => b.startup_id === s.id),
  );

  const supabase = await createClient();
  const rows = await Promise.all(
    active.map(async (startup): Promise<StartupRow> => {
      const mine = d.allotments.filter((a) => a.startup_id === startup.id);
      const seats = mine
        .filter((a) => overlapDays(a.start_date, a.end_date, ref, ref) > 0)
        .reduce((s, a) => s + a.quantity * (planById.get(a.seat_plan_id)?.seats ?? 0), 0);
      const rent = mine.reduce((s, a) => s + allotmentRent(a, m), 0);
      const led = d.ledger.filter((l) => l.startup_id === startup.id && l.period_month === m.month);
      const allocation = led.filter((l) => l.type === "ALLOCATION").reduce((s, l) => s + Number(l.amount), 0);
      let freeCredits = allocation;
      let freeExpected = false;
      if (!led.some((l) => l.type === "ALLOCATION")) {
        const { data } = await supabase.rpc("startup_month_credits", { p_startup_id: startup.id, p_month: m.month });
        freeCredits = Number(data ?? 0);
        freeExpected = true;
      }
      const bk = inMonth.filter((b) => b.startup_id === startup.id);
      const creditsUsed = bk.reduce((s, b) => s + Number(b.credits_used), 0);
      const creditsBeyond = bk.reduce((s, b) => s + Number(b.overage_credits), 0);
      const usageBilled = bk.reduce((s, b) => s + billedOf(b), 0);
      return {
        startup,
        seats,
        rent,
        freeCredits,
        freeExpected,
        creditsUsed,
        creditsBeyond,
        usageBilled,
        roomHours: bk.reduce((s, b) => s + hoursOf(b), 0),
        bookings: bk.length,
        total: rent + usageBilled,
      };
    }),
  );
  return rows.sort((a, b) => b.total - a.total || a.startup.name.localeCompare(b.startup.name));
}

// ---------------------------------------------------------------------------
// Trends over months (occupancy and revenue)
// ---------------------------------------------------------------------------

export type MonthTrend = {
  month: string;
  seatsAvg: number;
  occupancyAvg: number | null;
  rent: number;
  usage: number;
  outside: number;
  total: number;
  invoicedIssued: number;
  invoicedDraft: number;
  roomHours: number;
  roomUtilisation: number | null;
};

export function trend(d: ReportData): MonthTrend[] {
  const months: string[] = [];
  for (let m = d.from; m <= d.to; m = addMonths(m, 1)) months.push(m);
  return months.map((month) => {
    const occ = occupancy(d, month);
    const r = rooms(d, month);
    const inv = d.invoices.filter((i) => i.service_month === month);
    return {
      month,
      seatsAvg: occ.seatsAvg,
      occupancyAvg: occ.occupancyAvg,
      rent: occ.rentBilled,
      usage: r.billedStartups,
      outside: r.billedOutside,
      total: occ.rentBilled + r.billedStartups + r.billedOutside,
      invoicedIssued: inv.filter((i) => i.status === "ISSUED").reduce((s, i) => s + Number(i.total), 0),
      invoicedDraft: inv.filter((i) => i.status === "DRAFT").reduce((s, i) => s + Number(i.total), 0),
      roomHours: r.totalHours,
      roomUtilisation: r.utilisation,
    };
  });
}

// ---------------------------------------------------------------------------
// Contracts and data quality
// ---------------------------------------------------------------------------

export type ContractsSummary = {
  endingSoon: (Startup & { daysLeft: number })[];
  ended: (Startup & { seatsHeld: number })[];
  noSeats: Startup[];
  missingBilling: (Startup & { missing: string[] })[];
};

export function contracts(d: ReportData, withinDays = 90): ContractsSummary {
  const today = todayIST();
  const horizon = addDays(today, withinDays);
  const current = d.startups.filter((s) => s.contract_start <= today && s.contract_end >= today);
  const seatsHeld = (id: string) =>
    d.allotments
      .filter((a) => a.startup_id === id && overlapDays(a.start_date, a.end_date, today, today) > 0)
      .reduce((s, a) => s + a.quantity, 0);
  return {
    endingSoon: current
      .filter((s) => s.contract_end <= horizon)
      .map((s) => ({ ...s, daysLeft: dayDiff(today, s.contract_end) }))
      .sort((a, b) => a.daysLeft - b.daysLeft),
    // Contract over but still holding seats: rent keeps running on invoices.
    ended: d.startups
      .filter((s) => s.contract_end < today)
      .map((s) => ({ ...s, seatsHeld: seatsHeld(s.id) }))
      .filter((s) => s.seatsHeld > 0),
    noSeats: d.propertyId ? [] : current.filter((s) => seatsHeld(s.id) === 0),
    missingBilling: current
      .map((s) => ({
        ...s,
        missing: [
          !s.tenant_code && "tenant code",
          !s.legal_name && "legal name",
          !s.billing_address && "billing address",
          !s.billing_email && "billing email",
        ].filter((x): x is string => !!x),
      }))
      .filter((s) => s.missing.length > 0),
  };
}
