import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarPlus } from "lucide-react";
import { redirect } from "next/navigation";
import { requireProfile, type Profile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getCreditSnapshot } from "@/lib/queries";
import { LIVE_STATUSES, TIER_LABEL } from "@/lib/domain";
import { addDays, creditsLabel, formatCredits, formatDate, formatMonth, formatTime, istToISO, monthStartIST, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { OverageBadge, StatusBadge } from "@/components/bookings/status-badge";
import { SetupCard } from "@/components/setup/setup-card";
import { inDemo } from "@/lib/demo/guard";
import { getAdminSetup, getStartupSetup } from "@/lib/setup";
import { ADMIN_STEPS, FOUNDER_STEPS, MEMBER_STEPS } from "@/lib/setup-steps";

export const metadata: Metadata = { title: "Dashboard" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const profile = await requireProfile();
  if (profile.role === "SUPER_ADMIN") redirect("/commander");
  if (profile.role === "ADMIN") return <AdminDashboard profile={profile} />;
  if (profile.role === "STAFF") return <StaffDashboard profile={profile} />;
  return <StartupDashboard profile={profile} />;
}

/** Organisation employees: their own upcoming bookings and quick links. No credits. */
async function StaffDashboard({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const [{ data: upcoming }, { data: spaces }] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, starts_at, ends_at, status, space:spaces(name)")
      .eq("user_id", profile.id)
      .gte("ends_at", new Date().toISOString())
      .in("status", LIVE_STATUSES)
      .order("starts_at")
      .limit(8),
    supabase.from("spaces").select("id, name, requires_approval").eq("is_bookable", true).eq("is_active", true).order("name"),
  ]);
  return (
    <>
      <PageHeader
        title={`${greeting()}, ${profile.full_name.split(" ")[0]}`}
        description={`${profile.organization?.name ?? ""} · Staff bookings don't use startup credits.`}
        actions={
          <Button asChild>
            <Link href="/spaces">
              <CalendarPlus /> Book a space
            </Link>
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Your upcoming bookings</CardTitle>
            <Link href="/bookings" className="text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {upcoming && upcoming.length > 0 ? (
              <ul className="divide-y">
                {upcoming.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold">{b.space?.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {formatDate(b.starts_at)} · {formatTime(b.starts_at)} – {formatTime(b.ends_at)}
                      </span>
                    </div>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No bookings yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quick book</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1">
              {(spaces ?? []).map((s) => (
                <li key={s.id}>
                  <Link href={`/spaces/${s.id}`} className="flex items-center justify-between gap-2 rounded-md px-2 py-2 text-sm hover:bg-primary-soft">
                    <span className="font-semibold">{s.name}</span>
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

async function StartupDashboard({ profile }: { profile: Profile }) {
  const startup = profile.startup!;
  const supabase = await createClient();
  const now = new Date().toISOString();

  let upcomingQuery = supabase
    .from("bookings")
    .select("id, starts_at, ends_at, status, is_overage, purpose, space:spaces(name), user:users!bookings_user_id_fkey(full_name)")
    .gte("ends_at", now)
    .in("status", LIVE_STATUSES)
    .order("starts_at")
    .limit(5);
  if (profile.role === "MEMBER") upcomingQuery = upcomingQuery.eq("user_id", profile.id);

  const [snapshot, { data: upcoming }, { count: pendingCount }, { data: spaces }, setup] = await Promise.all([
    getCreditSnapshot(startup),
    upcomingQuery,
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING_APPROVAL")
      .gte("ends_at", now),
    supabase.from("spaces").select("id, name, hourly_credit_cost, requires_approval").eq("is_bookable", true).eq("is_active", true).order("hourly_credit_cost"),
    inDemo(profile) ? null : getStartupSetup(profile),
  ]);
  const founder = profile.role === "FOUNDER";

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${profile.full_name.split(" ")[0]}`}
        description={
          <>
            {startup.name} · <Badge variant="accent">{TIER_LABEL[startup.tier]}</Badge> · {formatMonth(snapshot.month)}
          </>
        }
        actions={
          <Button asChild>
            <Link href="/spaces">
              <CalendarPlus /> Book a space
            </Link>
          </Button>
        }
      />
      {setup && <SetupCard
        steps={founder ? FOUNDER_STEPS : MEMBER_STEPS}
        auto={setup}
        scope={`startup:${profile.startup_id}`}
        userId={profile.id}
        title={`Welcome to ${profile.organization?.name ?? "MiyeeSpace"}`}
      />}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Free credits left"
          value={formatCredits(snapshot.balance)}
          hint={`of ${formatCredits(snapshot.allocated)} this month`}
          tone={snapshot.allocated > 0 && snapshot.balance / snapshot.allocated < 0.2 ? "accent" : "primary"}
        />
        <StatCard label="Upcoming bookings" value={upcoming?.length === 5 ? "5+" : (upcoming?.length ?? 0)} hint={profile.role === "MEMBER" ? "Yours" : "Whole team"} />
        <StatCard label="Awaiting approval" value={pendingCount ?? 0} hint="Boardroom, hall, courtyard" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Coming up</CardTitle>
            <Link href="/bookings" className="text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {upcoming && upcoming.length > 0 ? (
              <ul className="divide-y">
                {upcoming.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold">{b.space?.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {formatDate(b.starts_at)} · {formatTime(b.starts_at)} – {formatTime(b.ends_at)}
                        {profile.role === "FOUNDER" && b.user && <> · {b.user.full_name}</>}
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <StatusBadge status={b.status} />
                      {b.is_overage && <OverageBadge />}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No bookings yet. Book a room for your next meeting.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick book</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1">
              {(spaces ?? []).map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/spaces/${s.id}`}
                    className="group flex items-center justify-between gap-2 rounded-md px-2 py-2 text-sm hover:bg-primary-soft"
                  >
                    <span className="flex flex-col">
                      <span className="font-semibold group-hover:text-primary">{s.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {creditsLabel(s.hourly_credit_cost)}/hr{s.requires_approval && " · needs approval"}
                      </span>
                    </span>
                    <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

async function AdminDashboard({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const today = todayIST();
  const month = monthStartIST();
  const dayStart = istToISO(today, "00:00");
  const dayEnd = istToISO(addDays(today, 1), "00:00");

  // The setup checklist is fetched alongside the figures (and skipped in the demo, which hides it).
  const [{ count: pendingCount }, { data: todays }, { data: usage }, { count: activeStartups }, { data: overage }, setup] = await Promise.all([
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "PENDING_APPROVAL"),
    supabase
      .from("bookings")
      .select("id, starts_at, ends_at, status, space:spaces(name), startup:startups(name)")
      .in("status", LIVE_STATUSES)
      .lt("starts_at", dayEnd)
      .gt("ends_at", dayStart)
      .order("starts_at"),
    supabase.from("v_monthly_credit_summary").select("*").eq("period_month", month).order("balance"),
    supabase.from("startups").select("id", { count: "exact", head: true }).lte("contract_start", today).gte("contract_end", today),
    supabase.from("v_overage_billable").select("overage_credits").eq("period_month", month),
    inDemo(profile) ? null : getAdminSetup(profile),
  ]);
  const overageTotal = (overage ?? []).reduce((s, r) => s + Number(r.overage_credits), 0);

  return (
    <>
      <PageHeader title={`${greeting()}, ${profile.full_name.split(" ")[0]}`} description={`Facility overview · ${formatDate(`${today}T12:00:00+05:30`)}`} />
      {setup && <SetupCard steps={ADMIN_STEPS} auto={setup} scope={`admin:${profile.org_id}`} userId={profile.id} title="Set up your incubator" wizardHref="/admin/setup" />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/approvals" className="rounded-lg">
          <StatCard label="Awaiting approval" value={pendingCount ?? 0} tone={(pendingCount ?? 0) > 0 ? "accent" : "default"} hint="Review requests →" />
        </Link>
        <StatCard label="Bookings today" value={todays?.length ?? 0} hint="Across all spaces" />
        <StatCard label="Active startups" value={activeStartups ?? 0} hint="Within contract" />
        <StatCard label="Overage this month" value={formatCredits(overageTotal)} hint="Credits to bill" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {todays && todays.length > 0 ? (
              <ul className="divide-y">
                {todays.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="flex flex-col">
                      <span className="font-semibold tabular-nums">
                        {formatTime(b.starts_at)} – {formatTime(b.ends_at)}
                      </span>
                      <span className="text-muted-foreground">
                        {b.space?.name} · {b.startup?.name}
                      </span>
                    </div>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No bookings today.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Credit usage · {formatMonth(month)}</CardTitle>
          </CardHeader>
          {usage && usage.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Startup</TableHead>
                  <TableHead className="text-right">Used</TableHead>
                  <TableHead className="text-right">Left</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usage.map((u) => {
                  const used = Number(u.deducted) - Number(u.refunded);
                  const pct = Number(u.allocated) > 0 ? Math.min(100, (used / Number(u.allocated)) * 100) : 0;
                  return (
                    <TableRow key={u.startup_id}>
                      <TableCell>
                        <div className="font-semibold">{u.startup_name}</div>
                        <div className="mt-1 h-1 w-full max-w-40 overflow-hidden rounded-full bg-muted">
                          <div className={pct >= 80 ? "h-full bg-accent" : "h-full bg-primary"} style={{ width: `${pct}%` }} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCredits(used)} / {formatCredits(u.allocated)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{formatCredits(u.balance)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <CardContent>
              <p className="py-6 text-center text-sm text-muted-foreground">No credit activity yet this month.</p>
            </CardContent>
          )}
        </Card>
      </div>
    </>
  );
}
