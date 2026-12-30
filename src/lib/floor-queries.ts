import "server-only";
import { createClient } from "@/lib/supabase/server";
import { byName } from "@/lib/floors";

export type FloorSummary = {
  id: string;
  name: string;
  level: number;
  planUrl: string | null;
  buildingId: string;
  buildingName: string;
  propertyId: string;
  propertyName: string;
};

/** Every floor of the caller's organisation, ordered property → building → level. */
export async function listFloors(): Promise<FloorSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("floors")
    .select("id, name, level, plan_url, building:buildings(id, name, sort_order, property:properties(id, name, created_at))");
  return (data ?? [])
    .filter((f) => f.building?.property)
    .map((f) => ({
      id: f.id,
      name: f.name,
      level: f.level,
      planUrl: f.plan_url,
      buildingId: f.building!.id,
      buildingName: f.building!.name,
      propertyId: f.building!.property!.id,
      propertyName: f.building!.property!.name,
      _p: f.building!.property!.created_at,
      _b: f.building!.sort_order,
    }))
    .sort((a, b) => a._p.localeCompare(b._p) || a._b - b._b || byName(a.buildingName, b.buildingName) || a.level - b.level)
    .map(({ _p, _b, ...f }) => {
      void _p;
      void _b;
      return f;
    });
}

export function floorLabel(f: Pick<FloorSummary, "buildingName" | "name">) {
  return `${f.buildingName} · ${f.name}`;
}

/** Everything the Floor Map shows for one floor on one date. */
export async function loadFloorMap(floorId: string, date: string, isToday: boolean) {
  const supabase = await createClient();
  const [{ data: units }, { data: seats }, { data: occupancy }] = await Promise.all([
    supabase.from("units").select("id, name, color").eq("floor_id", floorId).order("created_at"),
    supabase
      .from("seats")
      .select("id, name, unit_id, kind, space_id, capacity, is_active, description, pos_x, pos_y, pos_w, pos_h, plan:seat_plans(name)")
      .eq("floor_id", floorId),
    supabase.rpc("floor_occupancy", { p_floor_id: floorId, p_date: date }),
  ]);
  const occ = new Map((occupancy ?? []).map((o) => [o.seat_id, o]));
  const spaceIds = (seats ?? []).map((s) => s.space_id).filter((id): id is string => !!id);
  let busyRooms: string[] = [];
  if (isToday && spaceIds.length) {
    const now = new Date().toISOString();
    const { data: busy } = await supabase.from("v_space_busy_slots").select("space_id").in("space_id", spaceIds).lte("starts_at", now).gt("ends_at", now);
    busyRooms = [...new Set((busy ?? []).map((b) => b.space_id).filter((id): id is string => !!id))];
  }
  return {
    units: (units ?? []).sort((a, b) => byName(a.name, b.name)),
    busyRooms,
    seats: (seats ?? []).map((s) => {
      const o = occ.get(s.id);
      return {
        id: s.id,
        name: s.name,
        unitId: s.unit_id,
        kind: s.kind as "DESK" | "CABIN" | "ROOM" | "OTHER",
        planName: s.plan?.name ?? null,
        spaceId: s.space_id,
        capacity: s.capacity,
        isActive: s.is_active,
        description: s.description,
        pos: s.pos_x == null ? null : { x: Number(s.pos_x), y: Number(s.pos_y), w: Number(s.pos_w), h: Number(s.pos_h) },
        occupant: o
          ? { startupId: o.startup_id, name: o.startup_name, mine: !!o.is_mine, from: o.start_date, to: o.end_date }
          : null,
      };
    }),
  };
}
