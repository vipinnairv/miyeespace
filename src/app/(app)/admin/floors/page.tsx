import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, FileSpreadsheet, ImageIcon, Layers, Map as MapIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { byName, parseDateRange } from "@/lib/floors";
import { todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/credits/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AddBuildingForm, AddFloorForm, StructureActions } from "@/components/floors/structure-forms";

export const metadata: Metadata = { title: "Floors & seats" };

export default async function FloorsPage() {
  const supabase = await createClient();
  const today = todayIST();
  const [{ data: properties }, { data: buildings }, { data: floors }, { data: seats }, { data: held }] = await Promise.all([
    supabase.from("properties").select("id, name").order("created_at"),
    supabase.from("buildings").select("id, name, property_id, sort_order").order("sort_order"),
    supabase.from("floors").select("id, name, level, building_id, plan_url").order("level"),
    supabase.from("seats").select("id, floor_id, kind, is_active, pos_x"),
    supabase.from("allotment_seats").select("seat_id, during"),
  ]);
  const occupied = new Set(
    (held ?? [])
      .filter((h) => {
        const r = parseDateRange(h.during as string);
        return r.from <= today && (!r.to || r.to >= today);
      })
      .map((h) => h.seat_id),
  );
  const stats = (floorId?: string) => {
    const list = (seats ?? []).filter((s) => s.is_active && s.kind !== "ROOM" && (!floorId || s.floor_id === floorId));
    const taken = list.filter((s) => occupied.has(s.id)).length;
    return { total: list.length, taken, rooms: (seats ?? []).filter((s) => s.kind === "ROOM" && (!floorId || s.floor_id === floorId)).length };
  };
  const all = stats();
  const placed = (floorId: string) => (seats ?? []).filter((s) => s.floor_id === floorId && s.pos_x != null).length;
  const seatCount = (floorId: string) => (seats ?? []).filter((s) => s.floor_id === floorId).length;
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

  return (
    <>
      <PageHeader
        title="Floors & seats"
        description="Set up each building floor by floor: units, then every desk, cabin and room. Upload the floor plan to see who sits where."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/admin/floors/import">
                <FileSpreadsheet /> Import from Excel
              </Link>
            </Button>
            <Button asChild>
              <Link href="/floor-map">
                <MapIcon /> Open floor map
              </Link>
            </Button>
          </>
        }
      />

      {(buildings ?? []).length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Buildings" value={(buildings ?? []).length} hint={`${(floors ?? []).length} floors`} />
          <StatCard label="Desks & cabins" value={all.total} hint={`${all.rooms} meeting rooms`} />
          <StatCard label="Occupied today" value={all.taken} hint={`${all.total - all.taken} vacant`} />
          <StatCard label="Occupancy" value={`${pct(all.taken, all.total)}%`} hint="of active desks and cabins" />
        </div>
      )}

      {(buildings ?? []).length === 0 && (
        <Card className="border-t-4 border-t-primary">
          <CardHeader>
            <CardTitle>Set up your first building</CardTitle>
            <CardDescription>Four steps. Or import the Units and Sub-Units sheets you already have in Excel.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-3 sm:grid-cols-4">
              {[
                { icon: Building2, title: "Add a building", text: "Block A, Tower 2 …", tone: "bg-blue-100 text-blue-700" },
                { icon: Layers, title: "Add its floors", text: "GF, FF, 2nd Floor …", tone: "bg-violet-100 text-violet-700" },
                { icon: FileSpreadsheet, title: "Add units and seats", text: "Workstations, cabins, rooms", tone: "bg-teal-100 text-teal-700" },
                { icon: ImageIcon, title: "Upload the plan", text: "Then place each seat on it", tone: "bg-amber-100 text-amber-700" },
              ].map((s, i) => (
                <li key={s.title} className="flex gap-3 rounded-lg border bg-card p-3">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${s.tone}`}>
                    <s.icon className="size-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold">
                      {i + 1}. {s.title}
                    </div>
                    <div className="text-xs text-muted-foreground">{s.text}</div>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {(properties ?? []).map((property) => {
        const list = (buildings ?? []).filter((b) => b.property_id === property.id).sort((a, b) => a.sort_order - b.sort_order || byName(a.name, b.name));
        if (!list.length) return null;
        return (
          <section key={property.id} className="flex flex-col gap-3">
            {(properties ?? []).length > 1 && (
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{property.name}</h2>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((b) => {
                const bFloors = (floors ?? []).filter((f) => f.building_id === b.id);
                return (
                  <Card key={b.id} className="flex flex-col">
                    <CardHeader className="flex-row items-start justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <span className="grid size-8 place-items-center rounded-lg bg-blue-100 text-blue-700">
                            <Building2 className="size-4" />
                          </span>
                          {b.name}
                        </CardTitle>
                        <CardDescription className="mt-1">
                          {bFloors.length} floor{bFloors.length === 1 ? "" : "s"}
                        </CardDescription>
                      </div>
                      <StructureActions kind="building" id={b.id} name={b.name} />
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col gap-2">
                      {bFloors.map((f) => {
                        const s = stats(f.id);
                        const n = seatCount(f.id);
                        return (
                          <Link
                            key={f.id}
                            href={`/admin/floors/${f.id}`}
                            className="group flex items-center gap-3 rounded-lg border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
                          >
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-violet-100 text-sm font-bold text-violet-700">
                              {f.name.length <= 3 ? f.name : f.level === 0 ? "GF" : f.level < 0 ? `B${-f.level}` : `${f.level}F`}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                                {f.name}
                                {f.plan_url ? (
                                  <Badge variant="success">Plan · {placed(f.id)}/{n} placed</Badge>
                                ) : (
                                  <Badge variant="muted">No plan yet</Badge>
                                )}
                              </div>
                              <div className="mt-1.5 flex items-center gap-2">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                                  <div className="h-full rounded-full bg-primary" style={{ width: `${pct(s.taken, s.total)}%` }} />
                                </div>
                                <span className="text-xs tabular-nums text-muted-foreground">
                                  {s.taken}/{s.total} occupied{s.rooms ? ` · ${s.rooms} rooms` : ""}
                                </span>
                              </div>
                            </div>
                            <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        );
                      })}
                      <div className="mt-auto border-t pt-3">
                        <AddFloorForm buildingId={b.id} nextLevel={bFloors.length ? Math.max(...bFloors.map((f) => f.level)) + 1 : 0} />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle>Add a building</CardTitle>
          <CardDescription>A building or wing inside a property. Seat plans and prices stay on the property.</CardDescription>
        </CardHeader>
        <CardContent>
          <AddBuildingForm properties={properties ?? []} />
        </CardContent>
      </Card>
    </>
  );
}
