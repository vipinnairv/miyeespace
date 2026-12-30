import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Map as MapIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { SeatKind } from "@/lib/floors";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { PlanEditor } from "@/components/floors/plan-editor";

export const metadata: Metadata = { title: "Place seats on plan" };

export default async function PlanEditorPage({ params }: { params: Promise<{ floorId: string }> }) {
  const { floorId } = await params;
  const supabase = await createClient();
  const { data: floor } = await supabase.from("floors").select("id, name, plan_url, building:buildings(name)").eq("id", floorId).maybeSingle();
  if (!floor) notFound();
  if (!floor.plan_url) redirect(`/admin/floors/${floor.id}`);
  const [{ data: units }, { data: seats }] = await Promise.all([
    supabase.from("units").select("id, name, color").eq("floor_id", floor.id).order("created_at"),
    supabase.from("seats").select("id, name, unit_id, kind, pos_x, pos_y, pos_w, pos_h").eq("floor_id", floor.id),
  ]);
  const title = `${floor.building?.name ?? ""} · ${floor.name}`;
  return (
    <>
      <Link href={`/admin/floors/${floor.id}`} className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {title}
      </Link>
      <PageHeader
        title="Place seats on the plan"
        description={`${title}: mark where every desk, cabin and room is. Do it once; the floor map uses it from then on.`}
        actions={
          <Button asChild variant="outline">
            <Link href={`/floor-map?floor=${floor.id}`}>
              <MapIcon /> View floor map
            </Link>
          </Button>
        }
      />
      {(seats ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This floor has no seats yet. <Link href={`/admin/floors/${floor.id}`} className="font-semibold text-primary hover:underline">Add units and seats</Link> first.
        </p>
      ) : (
        <PlanEditor
          floorId={floor.id}
          planUrl={floor.plan_url}
          units={units ?? []}
          seats={(seats ?? []).map((s) => ({
            id: s.id,
            name: s.name,
            unitId: s.unit_id,
            kind: s.kind as SeatKind,
            pos: s.pos_x == null ? null : { x: Number(s.pos_x), y: Number(s.pos_y), w: Number(s.pos_w), h: Number(s.pos_h) },
          }))}
        />
      )}
    </>
  );
}
