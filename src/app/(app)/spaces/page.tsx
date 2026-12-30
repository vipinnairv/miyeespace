import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { DAY_END_HOUR, DAY_START_HOUR, SLOT_MINUTES } from "@/lib/domain";
import { addDays, formatMinutes, isValidDate, istToISO, minutesToHHMM, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { SpaceCard } from "@/components/spaces/space-card";

export const metadata: Metadata = { title: "Book a space" };

const TIMES = Array.from(
  { length: ((DAY_END_HOUR - DAY_START_HOUR) * 60) / SLOT_MINUTES + 1 },
  (_, i) => DAY_START_HOUR * 60 + i * SLOT_MINUTES,
);
const timeOk = (t: string | undefined) => typeof t === "string" && TIMES.some((m) => minutesToHHMM(m) === t);

export default async function SpacesPage({
  searchParams,
}: {
  searchParams: Promise<{ property?: string; date?: string; start?: string; end?: string }>;
}) {
  const [sp, profile] = await Promise.all([searchParams, requireProfile()]);
  const supabase = await createClient();
  const [{ data: spaces }, { data: properties }] = await Promise.all([
    supabase.from("spaces").select("*").eq("is_bookable", true).eq("is_active", true).order("hourly_credit_cost").order("name"),
    supabase.from("properties").select("id, name, credit_value").eq("is_active", true).order("created_at"),
  ]);
  const propertyById = new Map((properties ?? []).map((p) => [p.id, p]));
  const property = sp.property && propertyById.has(sp.property) ? sp.property : "";

  // Optional availability check for a date and time window.
  const today = todayIST();
  const date = isValidDate(sp.date) && sp.date >= today && sp.date <= addDays(today, 90) ? sp.date : "";
  const start = timeOk(sp.start) ? sp.start! : "";
  const end = timeOk(sp.end) && sp.end! > start ? sp.end! : "";
  const checking = Boolean(date && start && end);
  let busyIds = new Set<string>();
  if (checking) {
    const { data: busy } = await supabase
      .from("v_space_busy_slots")
      .select("space_id")
      .lt("starts_at", istToISO(date, end))
      .gt("ends_at", istToISO(date, start));
    busyIds = new Set((busy ?? []).map((b) => b.space_id ?? ""));
  }

  // Admin-only ("private") rooms are hidden from startups.
  const startupSide = profile.role === "FOUNDER" || profile.role === "MEMBER";
  const visible = (spaces ?? []).filter((s) => (!property || s.property_id === property) && (!startupSide || s.startups_can_book));
  const ordered = checking ? [...visible].sort((a, b) => Number(busyIds.has(a.id)) - Number(busyIds.has(b.id))) : visible;
  const instant = ordered.filter((s) => !s.requires_approval);
  const approval = ordered.filter((s) => s.requires_approval);
  const isAdmin = profile.role === "ADMIN";
  const actionLabel = isAdmin ? "Book or view schedule" : "Book now";

  return (
    <>
      <PageHeader title={isAdmin ? "Spaces" : "Book a space"} description="Meeting rooms and venues. All times are IST." />

      <Card>
        <CardContent className="pt-5">
          <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_auto] lg:items-end">
            {(properties ?? []).length > 1 && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="property">Property</Label>
                <Select id="property" name="property" defaultValue={property}>
                  <option value="">All properties</option>
                  {(properties ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="date">Date</Label>
              <Input id="date" name="date" type="date" min={today} max={addDays(today, 90)} defaultValue={date} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="start">From</Label>
              <Select id="start" name="start" defaultValue={start}>
                <option value="">Any</option>
                {TIMES.slice(0, -1).map((m) => (
                  <option key={m} value={minutesToHHMM(m)}>
                    {formatMinutes(m)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="end">To</Label>
              <Select id="end" name="end" defaultValue={end}>
                <option value="">Any</option>
                {TIMES.slice(1).map((m) => (
                  <option key={m} value={minutesToHHMM(m)}>
                    {formatMinutes(m)}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit">
              <Search /> Check availability
            </Button>
          </form>
          {checking ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Showing which rooms are free on {date.split("-").reverse().join("-")} from{" "}
              {formatMinutes(Number(start.slice(0, 2)) * 60 + Number(start.slice(3)))} to{" "}
              {formatMinutes(Number(end.slice(0, 2)) * 60 + Number(end.slice(3)))}.{" "}
              <Link href={property ? `/spaces?property=${property}` : "/spaces"} className="font-semibold text-primary hover:underline">
                Clear
              </Link>
            </p>
          ) : (
            (sp.date || sp.start || sp.end) && (
              <p className="mt-3 text-sm text-muted-foreground">Pick a date, a start and a later end time to check availability.</p>
            )
          )}
        </CardContent>
      </Card>

      {[
        { title: "Instant booking", hint: "Confirmed the moment you book.", list: instant },
        {
          title: "Venues that need approval",
          hint: "The facility team reviews these and sets up AV, mics or projectors on request.",
          list: approval,
        },
      ].map(
        (group) =>
          group.list.length > 0 && (
            <section key={group.title} className="flex flex-col gap-3">
              <div>
                <h2 className="text-base font-bold">{group.title}</h2>
                <p className="text-sm text-muted-foreground">{group.hint}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {group.list.map((space) => {
                  const prop = propertyById.get(space.property_id);
                  return (
                    <SpaceCard
                      key={space.id}
                      space={space}
                      propertyName={(properties ?? []).length > 1 ? prop?.name : undefined}
                      creditValue={Number(prop?.credit_value ?? 0)}
                      actionLabel={actionLabel}
                      href={date ? `/spaces/${space.id}?date=${date}` : undefined}
                      availability={checking ? (busyIds.has(space.id) ? "busy" : "free") : undefined}
                    />
                  );
                })}
              </div>
            </section>
          ),
      )}
      {visible.length === 0 && (
        <p className="rounded-lg border border-dashed bg-card p-8 text-center text-muted-foreground">
          No spaces are open for booking right now.
        </p>
      )}
    </>
  );
}
