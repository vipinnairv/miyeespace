import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, MapPin, ShieldCheck, Users, Zap } from "lucide-react";
import { formatRupees } from "@/lib/billing";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCreditSnapshot } from "@/lib/queries";
import { CATEGORY_LABEL } from "@/lib/domain";
import { addDays, creditsLabel, formatCredits, formatTime, isValidDate, istToISO, monthStartIST, nowMinutesIST, todayIST } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateNav } from "@/components/spaces/date-nav";
import { BookingPanel, type BusyRange } from "@/components/spaces/booking-panel";
import { StatusBadge } from "@/components/bookings/status-badge";

const BOOKING_WINDOW_DAYS = 90;

export default async function SpaceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceId: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const [{ spaceId }, { date: rawDate }, profile] = await Promise.all([params, searchParams, requireProfile()]);
  const today = todayIST();
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS);
  const date = isValidDate(rawDate) && rawDate >= today && rawDate <= maxDate ? rawDate : today;

  const supabase = await createClient();
  const { data: space } = await supabase
    .from("spaces")
    .select("*, property:properties(name, credit_value)")
    .eq("id", spaceId)
    .eq("is_bookable", true)
    .maybeSingle();
  if (!space) notFound();

  const dayStart = istToISO(date, "00:00");
  const dayEnd = istToISO(addDays(date, 1), "00:00");
  const isAdmin = profile.role === "ADMIN";
  const orgSide = isAdmin || profile.role === "STAFF";
  const creditValue = Number(space.property?.credit_value ?? 0);

  const [{ data: slots }, snapshot, { data: adminDay }, { data: startups }] = await Promise.all([
    supabase
      .from("v_space_busy_slots")
      .select("starts_at, ends_at, status")
      .eq("space_id", space.id)
      .lt("starts_at", dayEnd)
      .gt("ends_at", dayStart),
    profile.startup ? getCreditSnapshot(profile.startup, monthStartIST(date)) : null,
    isAdmin
      ? supabase
          .from("bookings")
          .select("id, starts_at, ends_at, status, purpose, external_name, startup:startups(name), user:users!bookings_user_id_fkey(full_name)")
          .eq("space_id", space.id)
          .in("status", ["AUTO_APPROVED", "PENDING_APPROVAL", "APPROVED"])
          .lt("starts_at", dayEnd)
          .gt("ends_at", dayStart)
          .order("starts_at")
      : { data: null },
    orgSide
      ? supabase.from("startups").select("id, name").lte("contract_start", date).gte("contract_end", date).order("name")
      : { data: null },
  ]);

  const dayStartMs = new Date(dayStart).getTime();
  const toMinutes = (iso: string) => Math.round((new Date(iso).getTime() - dayStartMs) / 60_000);
  // View columns are typed nullable; bookings guarantee both ends exist.
  const busy: BusyRange[] = (slots ?? []).flatMap((s) =>
    s.starts_at && s.ends_at
      ? [{ start: toMinutes(s.starts_at), end: toMinutes(s.ends_at), pending: s.status === "PENDING_APPROVAL" }]
      : [],
  );

  return (
    <>
      <div className="flex flex-col gap-3">
        <Link href="/spaces" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> All spaces
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {CATEGORY_LABEL[space.category]}
            </span>
            <h1 className="text-xl font-bold tracking-tight">{space.name}</h1>
            {space.description && <p className="text-sm text-muted-foreground">{space.description}</p>}
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-4" /> Up to {space.capacity}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4" /> {creditsLabel(space.hourly_credit_cost)} / hour ·{" "}
                {formatRupees(Number(space.hourly_credit_cost) * creditValue)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" /> {[space.location, space.property?.name].filter(Boolean).join(" · ")}
              </span>
              {space.requires_approval ? (
                <Badge variant="accent">
                  <ShieldCheck className="size-3" /> Needs admin approval
                </Badge>
              ) : (
                <Badge variant="success">
                  <Zap className="size-3" /> Instant confirmation
                </Badge>
              )}
            </div>
          </div>
          <DateNav basePath={`/spaces/${space.id}`} date={date} min={today} max={maxDate} />
        </div>
      </div>

      {space.photo_urls.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {space.photo_urls.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- user-uploaded photo
            <img key={url} src={url} alt={`${space.name} photo ${i + 1}`} className="h-44 w-auto shrink-0 rounded-lg border object-cover" />
          ))}
        </div>
      )}
      {(space.full_day_price !== null || space.half_day_price !== null || space.external_hourly_rate !== null) && (
        <p className="text-sm text-muted-foreground">
          {[
            space.full_day_price !== null && `Full day ${formatRupees(Number(space.full_day_price))}`,
            space.half_day_price !== null && `Half day ${formatRupees(Number(space.half_day_price))}`,
            space.external_hourly_rate !== null &&
              `Outside parties ${formatRupees(Number(space.external_hourly_rate))}/hour${space.external_min_hours ? ` (min ${space.external_min_hours} hours)` : ""}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}

      {!space.is_active && (
        <p className="rounded-md bg-accent-soft px-4 py-3 text-sm text-accent-foreground">
          This space is temporarily closed for bookings.
        </p>
      )}

      <BookingPanel
        space={{
          id: space.id,
          name: space.name,
          hourlyCreditCost: Number(space.hourly_credit_cost),
          requiresApproval: space.requires_approval,
          creditValue,
          externalHourlyRate: space.external_hourly_rate === null ? null : Number(space.external_hourly_rate),
          externalMinHours: space.external_min_hours === null ? null : Number(space.external_min_hours),
          outsidersAllowed: space.outsiders_allowed,
        }}
        startups={startups ?? []}
        date={date}
        busy={busy}
        nowMinutes={date === today ? nowMinutesIST() : null}
        balance={snapshot?.balance ?? 0}
        role={space.is_active && profile.role !== "SUPER_ADMIN" && (orgSide || space.startups_can_book) ? profile.role : "VIEW"}
      />

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Bookings on this day</CardTitle>
          </CardHeader>
          <CardContent>
            {adminDay && adminDay.length > 0 ? (
              <ul className="divide-y">
                {adminDay.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="flex flex-col">
                      <span className="font-semibold tabular-nums">
                        {formatTime(b.starts_at)} – {formatTime(b.ends_at)}
                      </span>
                      <span className="text-muted-foreground">
                        {b.external_name ? `${b.external_name} (outside)` : (b.startup?.name ?? "Organisation team")} ·{" "}
                        {b.user?.full_name} · {b.purpose}
                      </span>
                    </div>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing booked.</p>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
