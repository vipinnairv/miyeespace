import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Map as MapIcon, Move } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { SeatKind } from "@/lib/floors";
import { todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/credits/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StructureActions } from "@/components/floors/structure-forms";
import { PlanSource } from "@/components/floors/plan-source";
import { AiDetect } from "@/components/floors/ai-detect";
import { AddSeatsForm, AddUnitForm, SeatManager } from "@/components/floors/seat-manager";

export const metadata: Metadata = { title: "Floor" };

export default async function FloorPage({ params }: { params: Promise<{ floorId: string }> }) {
  const { floorId } = await params;
  const supabase = await createClient();
  const { data: floor } = await supabase
    .from("floors")
    .select("*, building:buildings(id, name, property_id, property:properties(name))")
    .eq("id", floorId)
    .maybeSingle();
  if (!floor || !floor.building) notFound();
  const today = todayIST();

  const [{ data: units }, { data: seats }, { data: plans }, { data: spaces }, { data: occupancy }] = await Promise.all([
    supabase.from("units").select("id, name, color, description").eq("floor_id", floor.id).order("created_at"),
    supabase.from("seats").select("*").eq("floor_id", floor.id),
    supabase.from("seat_plans").select("id, name").eq("property_id", floor.building.property_id).order("seats").order("name"),
    supabase.from("spaces").select("id, name").eq("property_id", floor.building.property_id).order("name"),
    supabase.rpc("floor_occupancy", { p_floor_id: floor.id, p_date: today }),
  ]);
  const occupant = new Map((occupancy ?? []).map((o) => [o.seat_id, o.startup_name ?? "Occupied"]));

  const rentable = (seats ?? []).filter((s) => s.is_active && s.kind !== "ROOM");
  const taken = rentable.filter((s) => occupant.has(s.id)).length;
  const placed = (seats ?? []).filter((s) => s.pos_x != null).length;
  const title = `${floor.building.name} · ${floor.name}`;
  const reviewSeats = (seats ?? []).map((s) => ({ id: s.id, name: s.name, placed: s.pos_x != null }));
  const reviewUnits = (units ?? []).map((u) => ({ id: u.id, name: u.name }));
  const aiEnabled = !!process.env.ANTHROPIC_API_KEY;

  return (
    <>
      <Link href="/admin/floors" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Floors &amp; seats
      </Link>
      <PageHeader
        title={title}
        description={`${floor.building.property?.name ?? ""} · Level ${floor.level}`}
        actions={
          <>
            <StructureActions kind="floor" id={floor.id} name={title} buildingId={floor.building.id} level={floor.level} redirectTo="/admin/floors" />
            {floor.plan_url && (
              <Button asChild variant="outline">
                <Link href={`/admin/floors/${floor.id}/plan`}>
                  <Move /> Place seats on plan
                </Link>
              </Button>
            )}
            <Button asChild>
              <Link href={`/floor-map?floor=${floor.id}`}>
                <MapIcon /> Floor map
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Desks & cabins" value={rentable.length} hint={`${(units ?? []).length} units`} />
        <StatCard label="Occupied today" value={taken} />
        <StatCard label="Vacant today" value={rentable.length - taken} />
        <StatCard label="On the plan" value={`${placed}/${(seats ?? []).length}`} hint={floor.plan_url ? "seats placed" : "upload a plan first"} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Floor plan</CardTitle>
          <CardDescription>
            The drawing of this floor. Build it from the CAD drawing (DXF), which also places labelled seats, or upload an image and place seats by
            hand or with AI. Seats can be moved, resized or added any time.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {floor.plan_url && (
            <Link href={`/admin/floors/${floor.id}/plan`} className="group relative block overflow-hidden rounded-lg border bg-muted/40">
              {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded plan of any size */}
              <img src={floor.plan_url} alt={`Plan of ${title}`} className="max-h-72 w-full object-contain" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                Place seats on this plan →
              </span>
            </Link>
          )}
          <PlanSource floorId={floor.id} hasPlan={!!floor.plan_url} seats={reviewSeats} units={reviewUnits} />
          {floor.plan_url && (
            <div className="rounded-lg border bg-muted/30 p-4">
              <h3 className="mb-3 text-sm font-semibold">Find seats on the plan with AI</h3>
              {aiEnabled ? (
                <AiDetect floorId={floor.id} planUrl={floor.plan_url} seats={reviewSeats} units={reviewUnits} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Optional add-on: AI can mark the desks, cabins and rooms on a plan image for you. Write to the MiyeeSpace team if you&apos;d like it switched on.
                  Until then, place seats in <b>Place seats on plan</b>.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Units and seats</CardTitle>
          <CardDescription>
            A unit groups seats (e.g. all workstations in one hall). Give each desk or cabin its seat plan so it can be allotted and billed.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <SeatManager
            floorId={floor.id}
            units={units ?? []}
            plans={plans ?? []}
            spaces={spaces ?? []}
            seats={(seats ?? []).map((s) => ({
              id: s.id,
              unitId: s.unit_id,
              name: s.name,
              kind: s.kind as SeatKind,
              seatPlanId: s.seat_plan_id,
              spaceId: s.space_id,
              capacity: s.capacity,
              areaSqft: s.area_sqft == null ? null : Number(s.area_sqft),
              isActive: s.is_active,
              description: s.description,
              placed: s.pos_x != null,
              occupant: occupant.get(s.id) ?? null,
            }))}
          />
          <div className="rounded-lg border bg-muted/30 p-4">
            <h3 className="mb-3 text-sm font-semibold">Add seats</h3>
            <AddSeatsForm units={units ?? []} plans={plans ?? []} spaces={spaces ?? []} />
          </div>
          <div className="rounded-lg border bg-muted/30 p-4">
            <h3 className="mb-3 text-sm font-semibold">Add a unit</h3>
            <AddUnitForm floorId={floor.id} />
          </div>
        </CardContent>
      </Card>
    </>
  );
}
