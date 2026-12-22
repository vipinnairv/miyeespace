import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { LIVE_STATUSES } from "@/lib/domain";
import { z } from "zod";
import { Download } from "lucide-react";
import { addMonths, cn, formatCredits, formatDate, formatTime, istToISO } from "@/lib/utils";
import { formatINR } from "@/lib/billing";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OverageBadge, StatusBadge } from "@/components/bookings/status-badge";
import { CancelBookingButton } from "@/components/bookings/cancel-booking-button";

export const metadata: Metadata = { title: "Bookings" };

const VIEWS = { upcoming: "Upcoming", past: "Past & cancelled", month: "By month" } as const;
type View = keyof typeof VIEWS;

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string; startup?: string }>;
}) {
  const [sp, profile] = await Promise.all([searchParams, requireProfile()]);
  const view: View = sp.view === "past" || sp.view === "month" ? sp.view : "upcoming";
  const month = parseMonthParam(sp.month);
  const ym = month.slice(0, 7);
  const isAdmin = profile.role === "ADMIN";
  const now = new Date().toISOString();

  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select(
      "id, starts_at, ends_at, purpose, status, credits_used, overage_credits, is_overage, user_id, admin_note, amount, rate_per_credit, external_name, space:spaces(name), startup:startups(name), user:users!bookings_user_id_fkey(full_name)",
    )
    .limit(view === "month" ? 2000 : 200);

  // RLS already limits founders/members to their startup; members see only their own here.
  if (profile.role === "MEMBER" || profile.role === "STAFF") query = query.eq("user_id", profile.id);
  const tenant = isAdmin && sp.startup ? sp.startup : "";
  if (view === "month") {
    query = query
      .gte("starts_at", istToISO(month, "00:00"))
      .lt("starts_at", istToISO(addMonths(month, 1), "00:00"))
      .order("starts_at", { ascending: true });
    if (tenant === "org") query = query.is("startup_id", null).is("external_name", null);
    else if (tenant === "external") query = query.not("external_name", "is", null);
    else if (z.uuid().safeParse(tenant).success) query = query.eq("startup_id", tenant);
  } else {
    query =
      view === "upcoming"
        ? query.gte("ends_at", now).in("status", LIVE_STATUSES).order("starts_at", { ascending: true })
        : query.or(`ends_at.lt.${now},status.in.(REJECTED,CANCELLED)`).order("starts_at", { ascending: false });
  }

  const [{ data: bookings }, { data: startups }] = await Promise.all([
    query,
    isAdmin && view === "month" ? supabase.from("startups").select("id, name").order("name") : { data: null },
  ]);
  const liveTotal = (bookings ?? [])
    .filter((b) => LIVE_STATUSES.includes(b.status))
    .reduce((sum, b) => sum + Number(b.amount), 0);
  const exportQuery = new URLSearchParams({ month: ym, ...(tenant ? { startup: tenant } : {}) });
  const canCancel = (b: { status: string; starts_at: string; user_id: string }) =>
    view === "upcoming" &&
    LIVE_STATUSES.includes(b.status as (typeof LIVE_STATUSES)[number]) &&
    (isAdmin || (b.starts_at > now && (profile.role === "FOUNDER" || b.user_id === profile.id)));

  return (
    <>
      <PageHeader
        title={isAdmin ? "All bookings" : profile.role === "FOUNDER" ? "Team bookings" : "My bookings"}
        description={profile.role === "FOUNDER" ? "Every booking made by your team." : undefined}
        actions={
          !isAdmin && (
            <Button asChild>
              <Link href="/spaces">
                <CalendarPlus /> Book a space
              </Link>
            </Button>
          )
        }
      />

      <div className="flex gap-1 border-b" role="tablist">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Link
            key={v}
            href={v === "month" ? `/bookings?view=month&month=${ym}` : `/bookings?view=${v}`}
            role="tab"
            aria-selected={v === view}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-semibold",
              v === view ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {VIEWS[v]}
          </Link>
        ))}
      </div>

      {view === "month" && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <MonthNav basePath="/bookings" month={month} extra={{ view: "month", ...(tenant ? { startup: tenant } : {}) }} monthsAhead={3} />
          <div className="flex flex-wrap items-end gap-3">
            {isAdmin && (
              <form method="get" className="flex items-end gap-2">
                <input type="hidden" name="view" value="month" />
                <input type="hidden" name="month" value={ym} />
                <label className="flex flex-col gap-1 text-sm font-semibold">
                  Booked for
                  <Select name="startup" defaultValue={tenant} className="w-56">
                    <option value="">Everyone</option>
                    <option value="org">Our own team</option>
                    <option value="external">Outside parties</option>
                    {(startups ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <Button type="submit" variant="outline">
                  Show
                </Button>
              </form>
            )}
            <Button asChild variant="outline">
              <a href={`/api/bookings/export?${exportQuery}`} download>
                <Download /> Export Excel
              </a>
            </Button>
          </div>
        </div>
      )}
      {view === "month" && (bookings ?? []).length > 0 && (
        <p className="text-sm text-muted-foreground">
          {(bookings ?? []).length} bookings · value of confirmed and pending bookings{" "}
          <span className="font-semibold text-foreground">{formatINR(liveTotal)}</span>
        </p>
      )}

      <Card>
        {bookings && bookings.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Space</TableHead>
                {isAdmin && <TableHead>Startup</TableHead>}
                <TableHead>Purpose</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Credits</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="whitespace-nowrap">
                    <div className="font-semibold">{formatDate(b.starts_at)}</div>
                    <div className="text-xs tabular-nums text-muted-foreground">
                      {formatTime(b.starts_at)} – {formatTime(b.ends_at)}
                    </div>
                  </TableCell>
                  <TableCell className="font-semibold">{b.space?.name}</TableCell>
                  {isAdmin && (
                    <TableCell>
                      {b.external_name ? (
                        <>
                          {b.external_name} <span className="text-xs text-muted-foreground">(outside)</span>
                        </>
                      ) : (
                        (b.startup?.name ?? <span className="text-muted-foreground">Our own team</span>)
                      )}
                    </TableCell>
                  )}
                  <TableCell className="max-w-64">
                    <div className="truncate" title={b.purpose}>{b.purpose}</div>
                    <div className="text-xs text-muted-foreground">
                      {b.user?.full_name}
                      {b.admin_note && <> · Note: {b.admin_note}</>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={b.status} />
                      {b.is_overage && <OverageBadge />}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCredits(b.credits_used)}
                    {b.is_overage && (
                      <div className="text-xs text-accent-foreground">{formatCredits(b.overage_credits)} billed</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums whitespace-nowrap">
                    {formatINR(Number(b.amount))}
                    {b.is_overage && (
                      <div className="text-xs text-accent-foreground">
                        {formatINR(Number(b.overage_credits) * Number(b.rate_per_credit))} billed
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{canCancel(b) && <CancelBookingButton bookingId={b.id} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-muted-foreground">
              {view === "upcoming" ? "No upcoming bookings." : view === "month" ? "No bookings this month." : "Nothing here yet."}
            </p>
            {!isAdmin && view === "upcoming" && (
              <Button asChild variant="outline">
                <Link href="/spaces">Find a space</Link>
              </Button>
            )}
          </div>
        )}
      </Card>
    </>
  );
}
