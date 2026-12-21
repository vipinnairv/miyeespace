import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { LIVE_STATUSES } from "@/lib/domain";
import { cn, formatCredits, formatDate, formatTime } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OverageBadge, StatusBadge } from "@/components/bookings/status-badge";
import { CancelBookingButton } from "@/components/bookings/cancel-booking-button";

export const metadata: Metadata = { title: "Bookings" };

const VIEWS = { upcoming: "Upcoming", past: "Past & cancelled" } as const;
type View = keyof typeof VIEWS;

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const [{ view: rawView }, profile] = await Promise.all([searchParams, requireProfile()]);
  const view: View = rawView === "past" ? "past" : "upcoming";
  const isAdmin = profile.role === "ADMIN";
  const now = new Date().toISOString();

  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select(
      "id, starts_at, ends_at, purpose, status, credits_used, overage_credits, is_overage, user_id, admin_note, space:spaces(name), startup:startups(name), user:users!bookings_user_id_fkey(full_name)",
    )
    .limit(200);

  // RLS already limits founders/members to their startup; members see only their own here.
  if (profile.role === "MEMBER" || profile.role === "STAFF") query = query.eq("user_id", profile.id);
  query =
    view === "upcoming"
      ? query.gte("ends_at", now).in("status", LIVE_STATUSES).order("starts_at", { ascending: true })
      : query.or(`ends_at.lt.${now},status.in.(REJECTED,CANCELLED)`).order("starts_at", { ascending: false });

  const { data: bookings } = await query;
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
            href={`/bookings?view=${v}`}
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
                  {isAdmin && <TableCell>{b.startup?.name ?? <span className="text-muted-foreground">Organisation staff</span>}</TableCell>}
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
                  <TableCell>{canCancel(b) && <CancelBookingButton bookingId={b.id} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-muted-foreground">
              {view === "upcoming" ? "No upcoming bookings." : "Nothing here yet."}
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
