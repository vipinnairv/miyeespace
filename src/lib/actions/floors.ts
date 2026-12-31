"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/actions/bookings";
import type { SaveState } from "@/lib/actions/startups";

async function orgAdmin() {
  const caller = await getProfile();
  return caller?.role === "ADMIN" && caller.is_active && caller.org_id ? caller : null;
}

const done = (message: string): SaveState => {
  revalidatePath("/", "layout");
  return { ok: true, message };
};
const fail = (message: string): SaveState => ({ ok: false, message });
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Check the form.";
const optionalText = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const optionalUuid = z.string().transform((v) => v || null).pipe(z.uuid().nullable());

const SEAT_KINDS = ["DESK", "CABIN", "ROOM", "OTHER"] as const;

// -----------------------------------------------------------------------------
// Buildings and floors
// -----------------------------------------------------------------------------
export async function saveBuilding(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const parsed = z
    .object({ id: z.uuid().optional(), propertyId: z.uuid("Choose a property."), name: z.string().trim().min(1, "Enter the building's name.").max(80) })
    .safeParse({ id: formData.get("id") || undefined, propertyId: formData.get("propertyId"), name: formData.get("name") });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = v.id
    ? await supabase.from("buildings").update({ name: v.name }).eq("id", v.id)
    : await supabase.from("buildings").insert({ org_id: caller.org_id!, property_id: v.propertyId, name: v.name });
  if (error) return fail(friendlyError(error));
  return done(v.id ? "Building renamed." : `${v.name} added.`);
}

export async function saveFloor(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const parsed = z
    .object({
      id: z.uuid().optional(),
      buildingId: z.uuid("Choose a building."),
      name: z.string().trim().min(1, "Enter the floor's name.").max(40),
      level: z.coerce.number().int("Level must be a whole number.").min(-10).max(200),
    })
    .safeParse({
      id: formData.get("id") || undefined,
      buildingId: formData.get("buildingId"),
      name: formData.get("name"),
      level: formData.get("level") || 0,
    });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = v.id
    ? await supabase.from("floors").update({ name: v.name, level: v.level }).eq("id", v.id)
    : await supabase.from("floors").insert({ org_id: caller.org_id!, building_id: v.buildingId, name: v.name, level: v.level });
  if (error) return fail(friendlyError(error));
  return done(v.id ? "Floor saved." : `Floor ${v.name} added.`);
}

/** Remove a building or floor with everything on it. Refused while any seat on it is allotted. */
export async function deleteFloorOrBuilding(kind: "building" | "floor", id: string): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  if (inDemo(caller)) return { ok: false, message: "Deleting floors and buildings is turned off in the demo, so the next visitor still sees them." };
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Not found." };
  const supabase = await createClient();
  const floorIds =
    kind === "floor"
      ? [id]
      : ((await supabase.from("floors").select("id").eq("building_id", id)).data ?? []).map((f) => f.id);
  if (floorIds.length) {
    const { data: seats } = await supabase.from("seats").select("id").in("floor_id", floorIds);
    const seatIds = (seats ?? []).map((s) => s.id);
    if (seatIds.length) {
      const { count } = await supabase.from("allotment_seats").select("seat_id", { count: "exact", head: true }).in("seat_id", seatIds);
      if (count) return { ok: false, message: `${count} seat allotment${count === 1 ? "" : "s"} use this ${kind}. Remove those allotments first.` };
    }
  }
  const { data, error } = await supabase.from(kind === "floor" ? "floors" : "buildings").delete().eq("id", id).select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Not found." };
  revalidatePath("/", "layout");
  return { ok: true, message: kind === "floor" ? "Floor removed." : "Building removed." };
}

const PLAN_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export async function uploadFloorPlan(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  if (inDemo(caller)) return fail(DEMO_BLOCKED);
  const floorId = String(formData.get("floorId") ?? "");
  if (!z.uuid().safeParse(floorId).success) return fail("Unknown floor.");
  const supabase = await createClient();
  const { data: floor } = await supabase.from("floors").select("id, plan_url").eq("id", floorId).maybeSingle();
  if (!floor) return fail("Floor not found.");

  if (formData.get("remove") === "1") {
    const { error } = await supabase.from("floors").update({ plan_url: null, plan_width: null, plan_height: null }).eq("id", floorId);
    if (error) return fail(friendlyError(error));
    return done("Floor plan removed. Seat positions are kept for when you upload a new one.");
  }

  const file = formData.get("plan");
  if (!(file instanceof File) || file.size === 0) return fail("Choose an image of the floor plan.");
  const ext = PLAN_TYPES[file.type];
  if (!ext) return fail("The plan must be a PNG, JPG or WEBP image. Export it from your CAD software as an image first.");
  if (file.size > 5 * 1024 * 1024) return fail("The image is larger than 5 MB. Export it at a lower resolution.");
  const width = Number(formData.get("width")) || null;
  const height = Number(formData.get("height")) || null;

  const storage = createAdminClient().storage.from("floor-plans");
  const path = `${caller.org_id}/${floorId}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await storage.upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) return fail("Couldn't upload the plan. Try a smaller image.");
  const url = storage.getPublicUrl(path).data.publicUrl;
  const { error } = await supabase.from("floors").update({ plan_url: url, plan_width: width, plan_height: height }).eq("id", floorId);
  if (error) return fail(friendlyError(error));
  return done("Floor plan uploaded. Now place the seats on it.");
}

// -----------------------------------------------------------------------------
// Units and seats
// -----------------------------------------------------------------------------
export async function saveUnit(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const parsed = z
    .object({
      id: z.uuid().optional(),
      floorId: z.uuid(),
      name: z.string().trim().min(1, "Enter the unit's name.").max(80),
      color: z.string().transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : null)),
      description: optionalText(300),
    })
    .safeParse({
      id: formData.get("id") || undefined,
      floorId: formData.get("floorId"),
      name: formData.get("name"),
      color: String(formData.get("color") ?? ""),
      description: String(formData.get("description") ?? ""),
    });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const row = { name: v.name, color: v.color, description: v.description };
  const { error } = v.id
    ? await supabase.from("units").update(row).eq("id", v.id)
    : await supabase.from("units").insert({ ...row, org_id: caller.org_id!, floor_id: v.floorId });
  if (error) return fail(friendlyError(error));
  return done(v.id ? "Unit saved." : `Unit ${v.name} added. Now add its seats.`);
}

export async function deleteUnit(id: string): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  const supabase = await createClient();
  const { data: seats } = await supabase.from("seats").select("id").eq("unit_id", id);
  const ids = (seats ?? []).map((s) => s.id);
  if (ids.length) {
    const { count } = await supabase.from("allotment_seats").select("seat_id", { count: "exact", head: true }).in("seat_id", ids);
    if (count) return { ok: false, message: "Some seats in this unit are allotted. Remove those allotments first." };
  }
  const { data, error } = await supabase.from("units").delete().eq("id", id).select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "Unit not found." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Unit removed." };
}

const seatFields = {
  kind: z.enum(SEAT_KINDS),
  seatPlanId: optionalUuid,
  spaceId: optionalUuid,
  capacity: z.coerce.number().int().min(0, "Capacity can't be negative.").max(500),
};

/** Add one seat, or a numbered run such as DBW_01 … DBW_20. */
export async function addSeats(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const parsed = z
    .object({
      unitId: z.uuid("Choose a unit."),
      prefix: z.string().trim().max(50),
      from: z.string().trim().max(6),
      to: z.string().trim().max(6),
      ...seatFields,
    })
    .safeParse({
      unitId: formData.get("unitId"),
      prefix: String(formData.get("prefix") ?? ""),
      from: String(formData.get("from") ?? ""),
      to: String(formData.get("to") ?? ""),
      kind: formData.get("kind"),
      seatPlanId: String(formData.get("seatPlanId") ?? ""),
      spaceId: String(formData.get("spaceId") ?? ""),
      capacity: formData.get("capacity") || 1,
    });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;

  let names: string[];
  if (!v.from && !v.to) {
    if (!v.prefix) return fail("Enter a seat name, or a name and a number range.");
    names = [v.prefix];
  } else {
    if (!/^\d+$/.test(v.from) || !/^\d+$/.test(v.to || v.from)) return fail("Numbers must be whole numbers, e.g. 01 to 20.");
    const a = Number(v.from);
    const b = Number(v.to || v.from);
    if (b < a) return fail("The last number must be the same as or after the first.");
    if (b - a >= 300) return fail("Add up to 300 seats at a time.");
    const width = v.from.length; // "01" keeps two digits
    names = Array.from({ length: b - a + 1 }, (_, i) => `${v.prefix}${String(a + i).padStart(width, "0")}`);
  }

  const supabase = await createClient();
  const { data: unit } = await supabase.from("units").select("id, floor_id").eq("id", v.unitId).maybeSingle();
  if (!unit) return fail("Unit not found.");
  const { error } = await supabase.from("seats").insert(
    names.map((name) => ({
      org_id: caller.org_id!,
      floor_id: unit.floor_id,
      unit_id: unit.id,
      name,
      kind: v.kind,
      seat_plan_id: v.seatPlanId,
      space_id: v.kind === "ROOM" ? v.spaceId : null,
      capacity: v.capacity,
    })),
  );
  if (error) return fail(friendlyError(error));
  return done(names.length === 1 ? `${names[0]} added.` : `${names.length} seats added (${names[0]} to ${names.at(-1)}).`);
}

export async function saveSeat(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await orgAdmin();
  if (!caller) return fail("Admins only.");
  const parsed = z
    .object({
      id: z.uuid(),
      unitId: z.uuid(),
      name: z.string().trim().min(1, "Enter the seat's name.").max(60),
      isActive: z.boolean(),
      areaSqft: z
        .string()
        .trim()
        .transform((v) => (v === "" ? null : Number(v)))
        .pipe(z.number({ error: "Area must be a number." }).min(0).nullable()),
      description: optionalText(300),
      ...seatFields,
    })
    .safeParse({
      id: formData.get("id"),
      unitId: formData.get("unitId"),
      name: formData.get("name"),
      isActive: formData.get("isActive") === "on",
      areaSqft: String(formData.get("areaSqft") ?? ""),
      description: String(formData.get("description") ?? ""),
      kind: formData.get("kind"),
      seatPlanId: String(formData.get("seatPlanId") ?? ""),
      spaceId: String(formData.get("spaceId") ?? ""),
      capacity: formData.get("capacity") || 0,
    });
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("seats")
    .update({
      unit_id: v.unitId,
      name: v.name,
      kind: v.kind,
      seat_plan_id: v.seatPlanId,
      space_id: v.kind === "ROOM" ? v.spaceId : null,
      capacity: v.capacity,
      is_active: v.isActive,
      area_sqft: v.areaSqft,
      description: v.description,
    })
    .eq("id", v.id)
    .select("id");
  if (error) return fail(friendlyError(error));
  if (!data?.length) return fail("Seat not found.");
  return done(`${v.name} saved.`);
}

export async function deleteSeats(ids: string[]): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  if (!ids.length || ids.some((id) => !z.uuid().safeParse(id).success)) return { ok: false, message: "Pick seats to remove." };
  const supabase = await createClient();
  const { count } = await supabase.from("allotment_seats").select("seat_id", { count: "exact", head: true }).in("seat_id", ids);
  if (count) return { ok: false, message: "Allotted seats can't be removed. Remove the allotment, or mark the seat inactive." };
  const { error } = await supabase.from("seats").delete().in("id", ids);
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: ids.length === 1 ? "Seat removed." : `${ids.length} seats removed.` };
}

const positionSchema = z.array(
  z.object({
    id: z.uuid(),
    x: z.number().min(0).max(100).nullable(),
    y: z.number().min(0).max(100).nullable(),
    w: z.number().min(0.2).max(100).nullable(),
    h: z.number().min(0.2).max(100).nullable(),
  }),
);

/** Save where each seat sits on the plan (percent of the image). */
export async function saveSeatPositions(floorId: string, positions: unknown): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  const parsed = positionSchema.safeParse(positions);
  if (!parsed.success || !z.uuid().safeParse(floorId).success) return { ok: false, message: "Couldn't read the positions." };
  const supabase = await createClient();
  const round = (n: number | null) => (n == null ? null : Math.round(n * 1000) / 1000);
  const results = await Promise.all(
    parsed.data.map((p) =>
      supabase
        .from("seats")
        .update({ pos_x: round(p.x), pos_y: round(p.y), pos_w: round(p.w), pos_h: round(p.h) })
        .eq("id", p.id)
        .eq("floor_id", floorId),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { ok: false, message: friendlyError(failed.error) };
  revalidatePath("/", "layout");
  return { ok: true, message: `Positions saved for ${parsed.data.length} seat${parsed.data.length === 1 ? "" : "s"}.` };
}

// -----------------------------------------------------------------------------
// Seats found in a CAD drawing
// -----------------------------------------------------------------------------
const boxSchema = {
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  w: z.number().min(0.2).max(100),
  h: z.number().min(0.2).max(100),
};
const drawingSchema = z
  .array(
    z.object({
      unitId: z.uuid().nullable(),
      newUnit: z.string().trim().min(1).max(80).nullable(),
      kind: z.enum(SEAT_KINDS),
      seats: z.array(z.object({ name: z.string().trim().min(1).max(60), ...boxSchema })).min(1).max(1000),
    }),
  )
  .min(1)
  .max(50);

const UNIT_COLORS = ["#2563eb", "#7c3aed", "#0d9488", "#e11d48", "#b45309", "#4f46e5", "#15803d", "#c026d3"];

/** Create the seats a CAD drawing labels (WS_01, CAB_03 …), already placed on the plan. */
export async function createSeatsFromDrawing(floorId: string, groups: unknown): Promise<ActionResult> {
  const caller = await orgAdmin();
  if (!caller) return { ok: false, message: "Admins only." };
  const parsed = drawingSchema.safeParse(groups);
  if (!parsed.success || !z.uuid().safeParse(floorId).success) return { ok: false, message: "Couldn't read the seats from the drawing." };
  const supabase = await createClient();
  const [{ data: floor }, { data: units }, { data: existing }] = await Promise.all([
    supabase.from("floors").select("id").eq("id", floorId).maybeSingle(),
    supabase.from("units").select("id, name").eq("floor_id", floorId),
    supabase.from("seats").select("name").eq("floor_id", floorId),
  ]);
  if (!floor) return { ok: false, message: "Floor not found." };
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const taken = new Set((existing ?? []).map((s) => key(s.name)));
  const unitIds = new Map((units ?? []).map((u) => [u.id, u.id]));
  const unitByName = new Map((units ?? []).map((u) => [u.name.toLowerCase(), u.id]));
  const round = (n: number) => Math.round(n * 1000) / 1000;

  let created = 0;
  let skipped = 0;
  let newUnits = 0;
  for (const g of parsed.data) {
    let unitId = g.unitId && unitIds.has(g.unitId) ? g.unitId : null;
    if (!unitId && g.newUnit) {
      unitId = unitByName.get(g.newUnit.toLowerCase()) ?? null;
      if (!unitId) {
        const { data: u, error } = await supabase
          .from("units")
          .insert({ org_id: caller.org_id!, floor_id: floorId, name: g.newUnit, color: UNIT_COLORS[(unitByName.size + newUnits) % UNIT_COLORS.length] })
          .select("id")
          .single();
        if (error) return { ok: false, message: friendlyError(error) };
        unitId = u.id;
        unitByName.set(g.newUnit.toLowerCase(), u.id);
        newUnits++;
      }
    }
    if (!unitId) return { ok: false, message: "Choose a unit for each group of seats." };
    const rows = g.seats
      .filter((s) => {
        const k = key(s.name);
        if (taken.has(k)) {
          skipped++;
          return false;
        }
        taken.add(k);
        return true;
      })
      .map((s) => ({
        org_id: caller.org_id!,
        floor_id: floorId,
        unit_id: unitId,
        name: s.name,
        kind: g.kind,
        capacity: g.kind === "ROOM" ? 6 : 1,
        pos_x: round(s.x),
        pos_y: round(s.y),
        pos_w: round(s.w),
        pos_h: round(s.h),
      }));
    if (!rows.length) continue;
    const { error } = await supabase.from("seats").insert(rows);
    if (error) return { ok: false, message: friendlyError(error) };
    created += rows.length;
  }
  revalidatePath("/", "layout");
  const parts = [`${created} seat${created === 1 ? "" : "s"} created from the drawing`];
  if (newUnits) parts.push(`${newUnits} new unit${newUnits === 1 ? "" : "s"}`);
  if (skipped) parts.push(`${skipped} already existed`);
  return { ok: true, message: parts.join(", ") + "." };
}
