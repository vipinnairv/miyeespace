import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireOrgRole } from "@/lib/auth/session";
import { contractStatus, getAvailableCabins, getTierDefaults } from "@/lib/queries";
import { TIER_LABEL } from "@/lib/domain";
import { addMonths, formatCredits, formatMonth, monthStartIST, todayIST } from "@/lib/utils";
import { formatRupees } from "@/lib/billing";
import { byName, parseDateRange } from "@/lib/floors";
import { Allotments } from "@/components/startups/allotments";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StartupForm } from "@/components/startups/startup-form";
import { ContractBadge } from "@/components/startups/contract-badge";
import { AddPersonForm } from "@/components/team/add-person-form";
import { PeopleTable } from "@/components/team/people-table";

export default async function StartupDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ startupId: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const [{ startupId }, { created }, profile] = await Promise.all([params, searchParams, requireOrgRole("ADMIN")]);
  const supabase = await createClient();
  const { data: startup } = await supabase.from("startups").select("*").eq("id", startupId).maybeSingle();
  if (!startup) notFound();

  const tierDefaults = getTierDefaults(profile.organization);
  const current = monthStartIST();
  const [{ data: people }, cabins, { data: plans }, { data: allotments }, { data: creditsNow }] = await Promise.all([
    supabase.from("users").select("id, full_name, email, role, is_active").eq("startup_id", startup.id).order("role").order("full_name"),
    getAvailableCabins(startup.id),
    supabase.from("seat_plans").select("id, name, seats, monthly_price, property:properties(name)").eq("is_active", true).order("seats"),
    supabase
      .from("allotments")
      .select("*, plan:seat_plans(name, seats, property:properties(name))")
      .eq("startup_id", startup.id)
      .order("start_date", { ascending: false }),
    supabase.rpc("startup_month_credits", { p_startup_id: startup.id, p_month: current }),
  ]);
  const [{ data: seatRows }, { data: held }] = await Promise.all([
    supabase
      .from("seats")
      .select("id, name, seat_plan_id, unit:units(name), floor:floors(name, level, building:buildings(name))")
      .eq("is_active", true)
      .not("seat_plan_id", "is", null),
    supabase.from("allotment_seats").select("seat_id, allotment_id, during"),
  ]);
  const seatName = new Map((seatRows ?? []).map((s) => [s.id, s.name]));
  const seatOptions = (seatRows ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    planId: s.seat_plan_id!,
    place: `${s.floor?.building?.name ?? ""} · ${s.floor?.name ?? ""} · ${s.unit?.name ?? ""}`,
    // Building, then floor level (ground first), then unit.
    sort: `${s.floor?.building?.name ?? ""}|${String((s.floor?.level ?? 0) + 100).padStart(3, "0")}|${s.unit?.name ?? ""}`,
    held: (held ?? []).filter((h) => h.seat_id === s.id).map((h) => parseDateRange(h.during as string)),
  }));
  const today = todayIST();
  const activeRows = (allotments ?? []).filter((a) => a.start_date <= today && (!a.end_date || a.end_date >= today));
  const seatsNow = activeRows.reduce((s, a) => s + a.quantity * (a.plan?.seats ?? 0), 0);
  const rentNow = activeRows.reduce((s, a) => s + a.quantity * Number(a.monthly_price), 0);

  // Statement months: contract start (or 6 months back) to this month, newest first.
  const firstMonth = `${startup.contract_start.slice(0, 7)}-01`;
  const months: string[] = [];
  for (let m = current; m >= firstMonth && months.length < 6; m = addMonths(m, -1)) months.push(m);

  return (
    <>
      <Link href="/admin/startups" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Startups
      </Link>
      <PageHeader
        title={startup.name}
        description={
          <span className="inline-flex items-center gap-2">
            <Badge variant="accent">{TIER_LABEL[startup.tier]}</Badge>
            <ContractBadge status={contractStatus(startup, todayIST())} />
            {startup.tenant_code && <Badge variant="muted">{startup.tenant_code}</Badge>}
          </span>
        }
      />

      {created && (people ?? []).length === 0 && (
        <p className="rounded-md bg-primary-soft px-4 py-3 text-sm text-primary">
          Startup created. Add the founder below so they can sign in and invite their team.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <StartupForm startup={startup} cabins={cabins} tierDefaults={tierDefaults} />
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Statements</CardTitle>
            <CardDescription>Credit use and overage by month.</CardDescription>
          </CardHeader>
          <CardContent>
            {months.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {months.map((m) => (
                  <li key={m}>
                    <Link
                      href={`/statements/${startup.id}/${m.slice(0, 7)}`}
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-primary-soft hover:text-primary"
                    >
                      <FileText className="size-4" /> {formatMonth(m)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Available once the contract starts.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Seats and monthly rent</CardTitle>
          <CardDescription>
            Now: {seatsNow} seat{seatsNow === 1 ? "" : "s"} · {formatRupees(rentNow)} a month · {formatCredits(Number(creditsNow ?? 0))}{" "}
            free credits this month. Rent goes on the contracted invoice each month.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Allotments
            startupId={startup.id}
            today={today}
            defaultStart={startup.contract_start > today ? startup.contract_start : current}
            plans={(plans ?? []).map((p) => ({
              id: p.id,
              name: p.name,
              seats: p.seats,
              monthlyPrice: Number(p.monthly_price),
              propertyName: p.property?.name ?? "",
            }))}
            rows={(allotments ?? []).map((a) => ({
              id: a.id,
              planName: a.plan?.name ?? "",
              propertyName: a.plan?.property?.name ?? "",
              seats: a.plan?.seats ?? 0,
              quantity: a.quantity,
              monthlyPrice: Number(a.monthly_price),
              startDate: a.start_date,
              endDate: a.end_date,
              note: a.note,
              seatNames: (held ?? [])
                .filter((h) => h.allotment_id === a.id)
                .map((h) => seatName.get(h.seat_id) ?? "")
                .filter(Boolean)
                .sort(byName),
            }))}
            seats={seatOptions}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>People</CardTitle>
        </CardHeader>
        <PeopleTable people={people ?? []} canManage={() => true} />
        <CardContent className="mt-2 flex flex-col gap-3 border-t pt-5">
          <h4 className="text-sm font-bold">Add a person</h4>
          <AddPersonForm mode="admin" startups={[]} fixedStartupId={startup.id} />
        </CardContent>
      </Card>
    </>
  );
}
