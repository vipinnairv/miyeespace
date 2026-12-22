import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { DAY_END_HOUR, DAY_START_HOUR, LIVE_STATUSES, STATUS_LABEL } from "@/lib/domain";
import { addDays, addMonths, cn, formatMonth, isValidDate, istDate, istToISO, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Enums } from "@/types/database.types";

export const metadata: Metadata = { title: "Booking calendar" };

const VIEWS = ["month", "week", "day", "list"] as const;
type View = (typeof VIEWS)[number];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_CHIPS = 4;

// Distinct, readable-with-white-text colours, one per room.
const PALETTE = [
  "#0057d9", "#b45309", "#15803d", "#be185d", "#7c3aed", "#0e7490",
  "#b91c1c", "#4d7c0f", "#c2410c", "#1d4ed8", "#a21caf", "#0f766e",
];

type CalEvent = {
  id: string;
  spaceId: string;
  start: string;
  end: string;
  day: string; // IST YYYY-MM-DD
  status: Enums<"booking_status">;
  who: string | null; // shown only when the viewer may see it
  purpose: string | null;
  mine: boolean;
};

const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const istHM = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hourCycle: "h23" });
/** "10:00" → "10a", "13:30" → "1:30p" */
function shortTime(iso: string) {
  const [h = 0, m = 0] = istHM.format(new Date(iso)).split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "a" : "p"}`;
}
const minutesOfDay = (iso: string) => {
  const [h = 0, m = 0] = istHM.format(new Date(iso)).split(":").map(Number);
  return h * 60 + m;
};
const dayLabel = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortDay = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string; property?: string }>;
}) {
  const [sp, profile] = await Promise.all([searchParams, requireProfile()]);
  const view: View = VIEWS.includes(sp.view as View) ? (sp.view as View) : "month";
  const today = todayIST();
  const date = isValidDate(sp.date) ? sp.date : today;
  const isAdmin = profile.role === "ADMIN";

  // Visible range [from, to) as IST dates
  const monthStart = `${date.slice(0, 7)}-01`;
  let from: string, to: string;
  if (view === "day") [from, to] = [date, addDays(date, 1)];
  else if (view === "week") {
    from = addDays(date, -weekday(date));
    to = addDays(from, 7);
  } else if (view === "list") [from, to] = [monthStart, addMonths(monthStart, 1)];
  else {
    from = addDays(monthStart, -weekday(monthStart));
    const monthEnd = addMonths(monthStart, 1);
    to = addDays(monthEnd, (7 - weekday(monthEnd)) % 7);
  }

  const supabase = await createClient();
  const [{ data: spaces }, { data: properties }] = await Promise.all([
    supabase.from("spaces").select("id, name, property_id").eq("is_bookable", true).order("name"),
    supabase.from("properties").select("id, name").eq("is_active", true).order("created_at"),
  ]);
  const property = sp.property && (properties ?? []).some((p) => p.id === sp.property) ? sp.property : "";
  const roomList = (spaces ?? []).filter((s) => !property || s.property_id === property);
  const roomIds = new Set(roomList.map((s) => s.id));
  const color = new Map((spaces ?? []).map((s, i) => [s.id, PALETTE[i % PALETTE.length]!]));
  const roomName = new Map((spaces ?? []).map((s) => [s.id, s.name]));

  const fromIso = istToISO(from, "00:00");
  const toIso = istToISO(to, "00:00");

  // Details for bookings the viewer may see (admins: all; others: their own or their startup's).
  const { data: detailed } = await supabase
    .from("bookings")
    .select("id, space_id, starts_at, ends_at, status, purpose, user_id, external_name, startup:startups(name), user:users!bookings_user_id_fkey(full_name)")
    .in("status", LIVE_STATUSES)
    .lt("starts_at", toIso)
    .gt("ends_at", fromIso)
    .order("starts_at")
    .limit(2000);
  const events = new Map<string, CalEvent>();
  for (const b of detailed ?? []) {
    events.set(b.id, {
      id: b.id,
      spaceId: b.space_id,
      start: b.starts_at,
      end: b.ends_at,
      day: istDate(b.starts_at).split("-").reverse().join("-"),
      status: b.status,
      who: b.external_name ? `${b.external_name} (outside)` : (b.startup?.name ?? `${b.user?.full_name ?? ""} (team)`),
      purpose: b.purpose,
      mine: b.user_id === profile.id,
    });
  }
  if (!isAdmin) {
    // Everyone else's bookings: room and time only.
    const { data: busy } = await supabase
      .from("v_space_busy_slots")
      .select("id, space_id, starts_at, ends_at, status")
      .lt("starts_at", toIso)
      .gt("ends_at", fromIso)
      .limit(2000);
    for (const b of busy ?? []) {
      if (!b.id || !b.space_id || !b.starts_at || !b.ends_at || !b.status || events.has(b.id)) continue;
      events.set(b.id, {
        id: b.id,
        spaceId: b.space_id,
        start: b.starts_at,
        end: b.ends_at,
        day: istDate(b.starts_at).split("-").reverse().join("-"),
        status: b.status,
        who: null,
        purpose: null,
        mine: false,
      });
    }
  }
  const list = [...events.values()].filter((e) => roomIds.has(e.spaceId)).sort((a, b) => a.start.localeCompare(b.start));
  const byDay = new Map<string, CalEvent[]>();
  for (const e of list) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);

  const href = (patch: Partial<{ view: View; date: string; property: string }>) => {
    const q = new URLSearchParams({ view, date, ...(property ? { property } : {}), ...patch });
    if (!q.get("property")) q.delete("property");
    return `/calendar?${q}`;
  };
  const step = view === "day" ? 1 : view === "week" ? 7 : 0;
  const prev = step ? addDays(date, -step) : addMonths(monthStart, -1);
  const next = step ? addDays(date, step) : addMonths(monthStart, 1);
  const title =
    view === "day"
      ? dayLabel.format(new Date(`${date}T00:00:00Z`))
      : view === "week"
        ? `${shortDay.format(new Date(`${from}T00:00:00Z`))} – ${shortDay.format(new Date(`${addDays(to, -1)}T00:00:00Z`))}`
        : formatMonth(monthStart);

  const chip = (e: CalEvent, withEnd = false) => (
    <div
      key={e.id}
      title={[roomName.get(e.spaceId), e.who, e.purpose, STATUS_LABEL[e.status]].filter(Boolean).join(" · ")}
      className={cn(
        "truncate rounded px-1.5 py-0.5 text-[11px] font-semibold text-white",
        e.status === "PENDING_APPROVAL" && "opacity-60 ring-1 ring-black/30 ring-inset",
        e.mine && "ring-2 ring-accent ring-offset-1",
      )}
      style={{ background: color.get(e.spaceId) }}
    >
      {shortTime(e.start)}
      {withEnd && `–${shortTime(e.end)}`} {roomName.get(e.spaceId)}
      {e.who && <span className="font-normal opacity-90"> · {e.who}</span>}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Booking calendar"
        description={isAdmin ? "Every booking in your organisation. Bookings you made are outlined." : "Busy times for every room. Your own bookings are outlined."}
        actions={
          profile.role !== "SUPER_ADMIN" && (
            <Button asChild>
              <Link href="/spaces">
                <Plus /> Book
              </Link>
            </Button>
          )
        }
      />

      <Card className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={href({ date: prev })} aria-label="Previous">
                <ChevronLeft />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={href({ date: next })} aria-label="Next">
                <ChevronRight />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={href({ date: today })}>Today</Link>
            </Button>
            <h2 className="ml-2 text-lg font-bold">{title}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(properties ?? []).length > 1 && (
              <div className="flex gap-1 rounded-md border p-0.5 text-sm">
                {[{ id: "", name: "All" }, ...(properties ?? [])].map((p) => (
                  <Link
                    key={p.id || "all"}
                    href={href({ property: p.id })}
                    className={cn("rounded px-2.5 py-1", p.id === property ? "bg-primary-soft font-semibold text-primary" : "text-muted-foreground hover:text-foreground")}
                  >
                    {p.name}
                  </Link>
                ))}
              </div>
            )}
            <div className="flex rounded-md bg-foreground p-0.5 text-sm" role="tablist">
              {VIEWS.map((v) => (
                <Link
                  key={v}
                  href={href({ view: v })}
                  role="tab"
                  aria-selected={v === view}
                  className={cn("rounded px-3 py-1 capitalize", v === view ? "bg-card font-semibold text-foreground" : "text-background/80 hover:text-background")}
                >
                  {v}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {view === "month" && (
          <div className="grid grid-cols-7 overflow-hidden rounded-md border text-sm">
            {WEEKDAYS.map((d) => (
              <div key={d} className="border-b bg-surface px-2 py-1.5 text-center text-xs font-bold">
                {d}
              </div>
            ))}
            {Array.from({ length: Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) }, (_, i) => addDays(from, i)).map((d) => {
              const dayEvents = byDay.get(d) ?? [];
              const inMonth = d.slice(0, 7) === monthStart.slice(0, 7);
              return (
                <div key={d} className={cn("flex min-h-28 flex-col gap-0.5 border-r border-b p-1", !inMonth && "bg-surface/60", d === today && "bg-primary-soft/40")}>
                  <Link href={href({ view: "day", date: d })} className={cn("self-end px-1 text-sm hover:underline", inMonth ? "font-semibold" : "text-muted-foreground", d === today && "text-primary")}>
                    {Number(d.slice(8))}
                  </Link>
                  {dayEvents.slice(0, MONTH_CHIPS).map((e) => chip(e))}
                  {dayEvents.length > MONTH_CHIPS && (
                    <Link href={href({ view: "day", date: d })} className="px-1 text-[11px] text-muted-foreground hover:text-primary hover:underline">
                      +{dayEvents.length - MONTH_CHIPS} more
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {view === "week" && (
          <div className="grid gap-2 md:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => (
              <div key={d} className={cn("flex min-h-40 flex-col gap-1 rounded-md border p-2", d === today && "border-primary")}>
                <Link href={href({ view: "day", date: d })} className="text-xs font-bold hover:underline">
                  {shortDay.format(new Date(`${d}T00:00:00Z`))}
                </Link>
                {(byDay.get(d) ?? []).map((e) => chip(e, true))}
                {(byDay.get(d) ?? []).length === 0 && <span className="text-xs text-muted-foreground">Free</span>}
              </div>
            ))}
          </div>
        )}

        {view === "day" && <DayTimeline rooms={roomList} events={byDay.get(date) ?? []} color={color} />}

        {view === "list" &&
          (list.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Booked for</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap">{shortDay.format(new Date(`${e.day}T00:00:00Z`))}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {shortTime(e.start)} – {shortTime(e.end)}
                    </TableCell>
                    <TableCell>
                      <span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: color.get(e.spaceId) }} />
                      {roomName.get(e.spaceId)}
                    </TableCell>
                    <TableCell>
                      {e.who ?? <span className="text-muted-foreground">Booked</span>}
                      {e.purpose && <div className="text-xs text-muted-foreground">{e.purpose}</div>}
                    </TableCell>
                    <TableCell>{STATUS_LABEL[e.status]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="p-6 text-center text-sm text-muted-foreground">No bookings this month.</p>
          ))}
      </Card>
    </>
  );
}

/** One row per room, hours across; bookings as positioned blocks. */
function DayTimeline({
  rooms,
  events,
  color,
}: {
  rooms: { id: string; name: string }[];
  events: CalEvent[];
  color: Map<string, string>;
}) {
  const startMin = DAY_START_HOUR * 60;
  const span = (DAY_END_HOUR - DAY_START_HOUR) * 60;
  const pct = (m: number) => `${(Math.min(Math.max(m - startMin, 0), span) / span) * 100}%`;
  const hours = Array.from({ length: DAY_END_HOUR - DAY_START_HOUR }, (_, i) => DAY_START_HOUR + i);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[900px]">
        <div className="grid grid-cols-[9rem_1fr] border-b pb-1 text-[11px] text-muted-foreground">
          <span />
          <div className="relative h-4">
            {hours.map((h) => (
              <span key={h} className="absolute -translate-x-1/2" style={{ left: pct(h * 60) }}>
                {h % 12 === 0 ? 12 : h % 12}
                {h < 12 ? "a" : "p"}
              </span>
            ))}
          </div>
        </div>
        {rooms.map((room) => (
          <div key={room.id} className="grid grid-cols-[9rem_1fr] border-b">
            <Link href={`/spaces/${room.id}`} className="truncate py-2 pr-2 text-sm font-semibold hover:text-primary hover:underline">
              {room.name}
            </Link>
            <div className="relative h-10">
              {hours.map((h) => (
                <span key={h} className="absolute inset-y-0 border-l border-dashed" style={{ left: pct(h * 60) }} />
              ))}
              {events
                .filter((e) => e.spaceId === room.id)
                .map((e) => {
                  const s = minutesOfDay(e.start);
                  const end = minutesOfDay(e.end) || 24 * 60;
                  return (
                    <div
                      key={e.id}
                      title={[e.who, e.purpose, STATUS_LABEL[e.status]].filter(Boolean).join(" · ")}
                      className={cn(
                        "absolute inset-y-1 overflow-hidden rounded px-1.5 text-[11px] leading-8 font-semibold whitespace-nowrap text-white",
                        e.status === "PENDING_APPROVAL" && "opacity-60",
                        e.mine && "ring-2 ring-accent",
                      )}
                      style={{ left: pct(s), width: `calc(${pct(end)} - ${pct(s)})`, background: color.get(e.spaceId) }}
                    >
                      {shortTime(e.start)}–{shortTime(e.end)} {e.who ?? ""}
                    </div>
                  );
                })}
            </div>
          </div>
        ))}
        {rooms.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No rooms.</p>}
      </div>
    </div>
  );
}
