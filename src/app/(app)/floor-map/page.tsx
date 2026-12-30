import type { Metadata } from "next";
import Link from "next/link";
import { Download, Settings2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireOrgRole } from "@/lib/auth/session";
import { listFloors, loadFloorMap } from "@/lib/floor-queries";
import { isValidDate, todayIST, ddmmyyyy } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/credits/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FloorMap } from "@/components/floors/floor-map";
import { MapControls } from "@/components/floors/map-controls";

export const metadata: Metadata = { title: "Floor map" };

export default async function FloorMapPage({ searchParams }: { searchParams: Promise<{ floor?: string; date?: string }> }) {
  const [profile, sp] = await Promise.all([requireOrgRole("ADMIN", "STAFF", "FOUNDER", "MEMBER"), searchParams]);
  const isAdmin = profile.role === "ADMIN";
  const today = todayIST();
  const date = sp.date && isValidDate(sp.date) ? sp.date : today;
  const floors = await listFloors();

  if (!floors.length) {
    return (
      <>
        <PageHeader title="Floor map" description="See who sits where, floor by floor." />
        <Card className="border-t-4 border-t-primary">
          <CardContent className="flex flex-col items-start gap-3 pt-5 text-sm">
            {isAdmin ? (
              <>
                <p>No floors are set up yet. Add your buildings, floors and seats, then upload each floor&apos;s plan.</p>
                <Button asChild>
                  <Link href="/admin/floors">
                    <Settings2 /> Set up floors &amp; seats
                  </Link>
                </Button>
              </>
            ) : (
              <p>The floor map isn&apos;t set up yet.</p>
            )}
          </CardContent>
        </Card>
      </>
    );
  }

  // Founders and members open on the floor where their startup sits.
  let floorId = floors.find((f) => f.id === sp.floor)?.id;
  if (!floorId && profile.startup_id) {
    const supabase = await createClient();
    const { data: mine } = await supabase
      .from("allotment_seats")
      .select("seat:seats(floor_id)")
      .limit(1);
    floorId = floors.find((f) => f.id === mine?.[0]?.seat?.floor_id)?.id;
  }
  const floor = floors.find((f) => f.id === floorId) ?? floors[0]!;
  const isToday = date === today;
  const { units, seats, busyRooms } = await loadFloorMap(floor.id, date, isToday);

  const rentable = seats.filter((s) => s.isActive && s.kind !== "ROOM");
  const taken = rentable.filter((s) => s.occupant).length;
  const byPlan = new Map<string, { total: number; taken: number }>();
  for (const s of rentable) {
    const k = s.planName ?? "No seat plan";
    const cur = byPlan.get(k) ?? { total: 0, taken: 0 };
    cur.total++;
    if (s.occupant) cur.taken++;
    byPlan.set(k, cur);
  }
  const mine = seats.filter((s) => s.occupant?.mine);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

  return (
    <>
      <PageHeader
        title="Floor map"
        description={`${floor.propertyName} · ${floor.buildingName} · ${floor.name}${isToday ? " · today" : ` · ${ddmmyyyy(date)}`}`}
        actions={
          isAdmin ? (
            <>
              <Button asChild variant="outline">
                <a href={`/floor-map/export?floor=${floor.id}&date=${date}`}>
                  <Download /> Excel
                </a>
              </Button>
              <Button asChild variant="outline">
                <Link href={`/admin/floors/${floor.id}`}>
                  <Settings2 /> Edit floor
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />
      <MapControls floors={floors} floorId={floor.id} date={date} today={today} />

      {mine.length > 0 && (
        <div className="rounded-lg border-l-4 border-primary bg-primary-soft px-4 py-3 text-sm">
          <span className="font-semibold text-primary">Your seats here:</span> {mine.map((s) => s.name).join(", ")}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="primary" label="Occupied" value={`${taken}/${rentable.length}`} hint={`${pct(taken, rentable.length)} · ${rentable.length - taken} vacant`} />
        {[...byPlan.entries()]
          .sort((a, b) => b[1].total - a[1].total)
          .slice(0, 3)
          .map(([name, c]) => (
            <StatCard key={name} label={name} value={`${c.taken}/${c.total}`} hint={`${pct(c.taken, c.total)} occupied`} />
          ))}
      </div>

      <FloorMap planUrl={floor.planUrl} units={units} seats={seats} busyRooms={busyRooms} isToday={isToday} isAdmin={isAdmin} />
    </>
  );
}
