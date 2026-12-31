"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { parseCsv } from "@/lib/csv";
import { readXlsx } from "@/lib/xlsx-read";

export type FloorImportState =
  | { ok: null }
  | { ok: boolean; message: string; created?: string[]; warnings?: string[] };

const MAX_ROWS = 3000;
/** Lower-case letters and digits only, so "Sub-Unit Type" matches "subunittype". */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** GF → 0, FF → 1, SF → 2, TF → 3, "4th Floor" → 4, Basement → -1. */
function floorLevel(name: string): number {
  const n = norm(name);
  if (/^(gf|g|ground|groundfloor|ug|upperground)$/.test(n)) return 0;
  if (/^(ff|first|firstfloor)$/.test(n)) return 1;
  if (/^(sf|second|secondfloor)$/.test(n)) return 2;
  if (/^(tf|third|thirdfloor)$/.test(n)) return 3;
  if (/^(b|lg|basement|lowerground|b1)/.test(n)) return -1;
  const d = n.match(/\d+/);
  return d ? Math.min(Number(d[0]), 200) : 0;
}

function seatKind(type: string, name: string): "DESK" | "CABIN" | "ROOM" | "OTHER" {
  const t = norm(type);
  if (t.includes("shared") || t.includes("meeting") || t.includes("board") || t.includes("conference")) return "ROOM";
  if (t.includes("cabin")) return "CABIN";
  if (t.includes("desk") || t.includes("workstation") || t.includes("seat") || t.includes("cubic")) return "DESK";
  const n = norm(name);
  if (n.includes("room") || n.includes("hall")) return "ROOM";
  if (n.includes("cabin")) return "CABIN";
  return t ? "OTHER" : "DESK";
}

const hex = (v: string) => (/^#?[0-9a-fA-F]{6}$/.test(v) ? `#${v.replace("#", "").toUpperCase()}` : null);
const num = (v: string) => (v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const yes = (v: string) => !/^(no|n|false|0|inactive)$/i.test(v.trim());

async function readTable(file: File): Promise<string[][] | string> {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".xlsx")) return await readXlsx(new Uint8Array(await file.arrayBuffer()));
    if (name.endsWith(".csv")) return parseCsv(await file.text());
  } catch {
    return `Couldn't read ${file.name}. Save it again as .xlsx or .csv and retry.`;
  }
  return `${file.name}: use an .xlsx or .csv file.`;
}

/**
 * Import buildings, floors, units and seats from Excel. Accepts the "Units" and
 * "Sub-Units" listings exported from other workspace software (Amspaces-style
 * columns), or our own template. Safe to run again: matches by name and updates.
 */
export async function importFloors(_prev: FloorImportState, formData: FormData): Promise<FloorImportState> {
  const caller = await getProfile();
  if (!(caller?.role === "ADMIN" && caller.is_active && caller.org_id)) return { ok: false, message: "Admins only." };
  if (inDemo(caller)) return { ok: false, message: DEMO_BLOCKED };
  const propertyId = String(formData.get("propertyId") ?? "");
  if (!z.uuid().safeParse(propertyId).success) return { ok: false, message: "Choose a property." };
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { ok: false, message: "Choose the Excel file(s) to import." };
  if (files.some((f) => f.size > 5 * 1024 * 1024)) return { ok: false, message: "Each file must be under 5 MB." };
  const allotTagged = formData.get("allotTagged") === "on";
  const allotFrom = String(formData.get("allotFrom") ?? "");
  if (allotTagged && !z.iso.date().safeParse(allotFrom).success) return { ok: false, message: "Pick the date the tagged allotments start." };

  type UnitRow = { building: string; floor: string; unit: string; color: string | null; description: string | null };
  type SeatRow = UnitRow & {
    seat: string;
    kind: ReturnType<typeof seatKind>;
    planName: string;
    active: boolean;
    capacity: number;
    area: number | null;
    seatDescription: string | null;
    tenant: string;
    line: number;
  };
  const unitRows: UnitRow[] = [];
  const seatRows: SeatRow[] = [];
  const warnings: string[] = [];

  for (const file of files) {
    const table = await readTable(file);
    if (typeof table === "string") return { ok: false, message: table };
    const headerAt = table.findIndex((r) => r.some((c) => ["unitname", "subunitname", "seatname"].includes(norm(c))));
    if (headerAt < 0) return { ok: false, message: `${file.name}: no "Unit Name" or "Sub Unit Name" column found.` };
    const header = (table[headerAt] ?? []).map(norm);
    const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
    const c = {
      seat: col("subunitname", "seatname", "seat"),
      unit: col("unitname", "unit"),
      floor: col("floorname", "floor"),
      building: col("buildingname", "building", "block", "wing"),
      type: col("subunittype", "seattype", "type"),
      plan: col("subunitinventorytype", "seatplan", "plan", "inventorytype"),
      active: col("active"),
      color: col("color", "colour"),
      ws: col("workstation", "workstations", "seats", "capacity"),
      billable: col("totalbillableunits", "billableunits"),
      area: col("carpetarea", "areasqft", "area"),
      description: col("description"),
      tenant: col("tagtenants", "tenant", "startup"),
    };
    const isSeats = c.seat >= 0;
    if (c.unit < 0 || c.floor < 0 || c.building < 0)
      return { ok: false, message: `${file.name}: needs Unit Name, Floor and Building columns.` };
    const rows = table.slice(headerAt + 1);
    if (rows.length > MAX_ROWS) return { ok: false, message: `${file.name}: up to ${MAX_ROWS} rows at a time.` };
    rows.forEach((r, i) => {
      const get = (idx: number) => (idx >= 0 ? (r[idx] ?? "").trim() : "");
      const first = r.find((v) => v?.trim())?.trim() ?? "";
      if (!first || /^total$/i.test(first)) return; // blank or "Total" line
      const base: UnitRow = {
        building: get(c.building),
        floor: get(c.floor),
        unit: get(c.unit),
        color: hex(get(c.color)),
        description: get(c.description).slice(0, 300) || null,
      };
      if (!base.building || !base.floor || !base.unit) {
        warnings.push(`${file.name} line ${headerAt + i + 2}: missing building, floor or unit; skipped.`);
        return;
      }
      if (!isSeats) {
        unitRows.push(base);
        return;
      }
      const seat = get(c.seat);
      if (!seat) return;
      const ws = num(get(c.ws));
      const billable = num(get(c.billable));
      seatRows.push({
        ...base,
        color: null,
        description: null,
        seat: seat.slice(0, 60),
        kind: seatKind(get(c.type), seat),
        planName: get(c.plan),
        active: c.active < 0 ? true : yes(get(c.active)),
        capacity: Math.max(0, Math.min(500, Math.round(ws || billable || 1))),
        area: num(get(c.area)) || null,
        seatDescription: get(c.description).slice(0, 300) || null,
        tenant: get(c.tenant),
        line: headerAt + i + 2,
      });
    });
  }
  if (!unitRows.length && !seatRows.length) return { ok: false, message: "No rows to import." };

  const supabase = await createClient();
  const orgId = caller.org_id;
  const created: string[] = [];

  // --- Buildings ------------------------------------------------------------
  const allRows: UnitRow[] = [...unitRows, ...seatRows];
  const { data: existingBuildings } = await supabase.from("buildings").select("id, name").eq("property_id", propertyId);
  const buildingId = new Map((existingBuildings ?? []).map((b) => [norm(b.name), b.id]));
  const newBuildings = [...new Map(allRows.filter((r) => !buildingId.has(norm(r.building))).map((r) => [norm(r.building), r.building])).values()];
  if (newBuildings.length) {
    const { data, error } = await supabase
      .from("buildings")
      .insert(newBuildings.map((name) => ({ org_id: orgId, property_id: propertyId, name })))
      .select("id, name");
    if (error) return { ok: false, message: friendlyError(error) };
    data.forEach((b) => buildingId.set(norm(b.name), b.id));
    created.push(`${data.length} building${data.length === 1 ? "" : "s"}`);
  }

  // --- Floors ---------------------------------------------------------------
  const bIds = [...new Set(buildingId.values())];
  const { data: existingFloors } = await supabase.from("floors").select("id, name, building_id").in("building_id", bIds);
  const fKey = (b: string, f: string) => `${buildingId.get(norm(b))}|${norm(f)}`;
  const floorId = new Map((existingFloors ?? []).map((f) => [`${f.building_id}|${norm(f.name)}`, f.id]));
  const newFloors = [...new Map(allRows.filter((r) => !floorId.has(fKey(r.building, r.floor))).map((r) => [fKey(r.building, r.floor), r])).values()];
  if (newFloors.length) {
    const { data, error } = await supabase
      .from("floors")
      .insert(newFloors.map((r) => ({ org_id: orgId, building_id: buildingId.get(norm(r.building))!, name: r.floor, level: floorLevel(r.floor) })))
      .select("id, name, building_id");
    if (error) return { ok: false, message: friendlyError(error) };
    data.forEach((f) => floorId.set(`${f.building_id}|${norm(f.name)}`, f.id));
    created.push(`${data.length} floor${data.length === 1 ? "" : "s"}`);
  }

  // --- Units ----------------------------------------------------------------
  const fIds = [...new Set(floorId.values())];
  const { data: existingUnits } = await supabase.from("units").select("id, name, floor_id").in("floor_id", fIds);
  const uKey = (r: UnitRow) => `${floorId.get(fKey(r.building, r.floor))}|${norm(r.unit)}`;
  const unitId = new Map((existingUnits ?? []).map((u) => [`${u.floor_id}|${norm(u.name)}`, u.id]));
  // A unit listed in a Units file brings its colour and description.
  const unitInfo = new Map(unitRows.map((r) => [uKey(r), r]));
  const newUnits = [...new Map(allRows.filter((r) => !unitId.has(uKey(r))).map((r) => [uKey(r), unitInfo.get(uKey(r)) ?? r])).values()];
  if (newUnits.length) {
    const { data, error } = await supabase
      .from("units")
      .insert(newUnits.map((r) => ({ org_id: orgId, floor_id: floorId.get(fKey(r.building, r.floor))!, name: r.unit, color: r.color, description: r.description })))
      .select("id, name, floor_id");
    if (error) return { ok: false, message: friendlyError(error) };
    data.forEach((u) => unitId.set(`${u.floor_id}|${norm(u.name)}`, u.id));
    created.push(`${data.length} unit${data.length === 1 ? "" : "s"}`);
  }
  for (const r of unitRows) {
    const id = unitId.get(uKey(r));
    if (id && (r.color || r.description) && !newUnits.includes(r))
      await supabase.from("units").update({ color: r.color, description: r.description }).eq("id", id);
  }

  // --- Seats ----------------------------------------------------------------
  if (seatRows.length) {
    const [{ data: plans }, { data: spaces }] = await Promise.all([
      supabase.from("seat_plans").select("id, name").eq("property_id", propertyId),
      supabase.from("spaces").select("id, name").eq("property_id", propertyId),
    ]);
    const planId = new Map((plans ?? []).map((p) => [norm(p.name), p.id]));
    const spaceId = new Map((spaces ?? []).map((s) => [norm(s.name), s.id]));
    const missingPlans = new Map<string, number>();

    const { data: existingSeats } = await supabase.from("seats").select("id, name, floor_id").in("floor_id", fIds);
    const known = new Set((existingSeats ?? []).map((s) => `${s.floor_id}|${s.name}`));
    const seen = new Set<string>();
    const withPlan: Record<string, unknown>[] = [];
    const withoutPlan: Record<string, unknown>[] = [];
    let added = 0;
    for (const r of seatRows) {
      const fid = floorId.get(fKey(r.building, r.floor))!;
      const key = `${fid}|${r.seat}`;
      if (seen.has(key)) {
        warnings.push(`Line ${r.line}: ${r.seat} appears twice on ${r.building} ${r.floor}; the first one is kept.`);
        continue;
      }
      seen.add(key);
      if (!known.has(key)) added++;
      const pid = r.planName ? planId.get(norm(r.planName)) : undefined;
      if (r.planName && !pid && r.kind !== "ROOM") missingPlans.set(r.planName, (missingPlans.get(r.planName) ?? 0) + 1);
      const row: Record<string, unknown> = {
        org_id: orgId,
        floor_id: fid,
        unit_id: unitId.get(uKey(r))!,
        name: r.seat,
        kind: r.kind,
        capacity: r.capacity,
        is_active: r.active,
        area_sqft: r.area,
        description: r.seatDescription,
        space_id: r.kind === "ROOM" ? spaceId.get(norm(r.seat)) ?? null : null,
      };
      if (pid) withPlan.push({ ...row, seat_plan_id: pid });
      else withoutPlan.push(row);
    }
    for (const batch of [withPlan, withoutPlan]) {
      for (let i = 0; i < batch.length; i += 500) {
        const { error } = await supabase
          .from("seats")
          // Columns not sent (like plan positions) are kept on existing seats.
          .upsert(batch.slice(i, i + 500) as never, { onConflict: "floor_id,name" });
        if (error) return { ok: false, message: friendlyError(error) };
      }
    }
    created.push(`${added} new seat${added === 1 ? "" : "s"}`);
    const updated = seen.size - added;
    if (updated) created.push(`${updated} seat${updated === 1 ? "" : "s"} updated`);
    for (const [name, n] of missingPlans)
      warnings.push(
        `${n} seat${n === 1 ? "" : "s"} of type "${name}" have no matching seat plan. Add a seat plan with exactly that name under Properties & pricing, then import again (or set the plan on each seat).`,
      );

    // --- Optional: allot tagged seats to matching startups ------------------
    const tagged = seatRows.filter((r) => r.tenant && !/^(na|n\/a|vacant|-|none)$/i.test(r.tenant));
    if (tagged.length && !allotTagged)
      warnings.push(`${tagged.length} seats are tagged to tenants. Tick "Also allot tagged seats" to allot them, or allot from each startup's page.`);
    if (tagged.length && allotTagged) {
      const { data: startups } = await supabase.from("startups").select("id, name");
      const startupId = new Map((startups ?? []).map((s) => [norm(s.name), s.id]));
      const { data: seatsNow } = await supabase.from("seats").select("id, name, floor_id, seat_plan_id").in("floor_id", fIds);
      const seatByKey = new Map((seatsNow ?? []).map((s) => [`${s.floor_id}|${s.name}`, s]));
      const groups = new Map<string, { startup: string; plan: string; seats: string[]; names: string[] }>();
      const unknownStartups = new Set<string>();
      for (const r of tagged) {
        const sid = startupId.get(norm(r.tenant));
        const seat = seatByKey.get(`${floorId.get(fKey(r.building, r.floor))}|${r.seat}`);
        if (!sid) {
          unknownStartups.add(r.tenant);
          continue;
        }
        if (!seat?.seat_plan_id) {
          warnings.push(`${r.seat}: tagged to ${r.tenant} but has no seat plan, so it wasn't allotted.`);
          continue;
        }
        const g = groups.get(`${sid}|${seat.seat_plan_id}`) ?? { startup: sid, plan: seat.seat_plan_id, seats: [], names: [] };
        g.seats.push(seat.id);
        g.names.push(r.seat);
        groups.set(`${sid}|${seat.seat_plan_id}`, g);
      }
      if (unknownStartups.size)
        warnings.push(`Not allotted, no startup with this name: ${[...unknownStartups].slice(0, 15).join(", ")}${unknownStartups.size > 15 ? "…" : ""}. Add the startup first.`);
      const { data: planPrices } = await supabase.from("seat_plans").select("id, monthly_price").in("id", [...new Set([...groups.values()].map((g) => g.plan))]);
      const price = new Map((planPrices ?? []).map((p) => [p.id, Number(p.monthly_price)]));
      let allotted = 0;
      for (const g of groups.values()) {
        const { error } = await supabase.rpc("allot_seats", {
          p_startup_id: g.startup,
          p_seat_plan_id: g.plan,
          p_seat_ids: g.seats,
          p_monthly_price: price.get(g.plan) ?? 0,
          p_start: allotFrom,
          p_note: "Imported from Excel",
        });
        if (error) warnings.push(`${g.names.slice(0, 4).join(", ")}${g.names.length > 4 ? "…" : ""}: ${friendlyError(error)}`);
        else allotted += g.seats.length;
      }
      if (allotted) created.push(`${allotted} seat${allotted === 1 ? "" : "s"} allotted`);
    }
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: created.length ? `Imported: ${created.join(", ")}.` : "Nothing new; everything was already there.",
    created,
    warnings: warnings.slice(0, 40),
  };
}
