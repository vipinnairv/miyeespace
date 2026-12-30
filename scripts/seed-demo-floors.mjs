// Optional, local only: a demo floor map. Run after scripts/seed-demo.mjs and
// scripts/seed-demo-history.mjs:
//   node --env-file=.env.local scripts/seed-demo-floors.mjs
// Adds Block A (Main Building) with a ground floor plan (an illustrative
// drawing in scripts/demo/), its workstations, cabins and rooms placed on the
// plan, a first floor without a plan, and links the existing demo allotments
// to named seats (including a desk hand-over on the 1st of next month).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Refusing to seed demo data into a non-local project");
const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

const org = must(await db.from("organizations").select("id").eq("slug", "demo").single());
const main = must(await db.from("properties").select("id").eq("org_id", org.id).eq("name", "Main Building").single());
const plans = Object.fromEntries(must(await db.from("seat_plans").select("id, name").eq("property_id", main.id)).map((p) => [p.name, p.id]));
const spaces = Object.fromEntries(must(await db.from("spaces").select("id, name").eq("property_id", main.id)).map((s) => [s.name, s.id]));

const geo = JSON.parse(readFileSync(new URL("./demo/floor-plan-gf.json", import.meta.url), "utf8"));
const png = readFileSync(new URL("./demo/floor-plan-gf.png", import.meta.url));

const building = must(await db.from("buildings").upsert({ org_id: org.id, property_id: main.id, name: "Block A" }, { onConflict: "property_id,name" }).select().single());
const path = `${org.id}/demo-gf.png`;
await db.storage.from("floor-plans").upload(path, png, { contentType: "image/png", upsert: true });
const planUrl = db.storage.from("floor-plans").getPublicUrl(path).data.publicUrl;
const gf = must(
  await db
    .from("floors")
    .upsert({ org_id: org.id, building_id: building.id, name: "Ground Floor", level: 0, plan_url: planUrl, plan_width: geo.width, plan_height: geo.height }, { onConflict: "building_id,name" })
    .select()
    .single(),
);
const ff = must(await db.from("floors").upsert({ org_id: org.id, building_id: building.id, name: "First Floor", level: 1 }, { onConflict: "building_id,name" }).select().single());

const unitColors = { "Open Workstations": "#6AABF1", "Lift Off Cabins": "#A78BFA", "Meeting Rooms": "#38BDF8", "Hot Desks": "#34D399" };
const unit = async (floorId, name) =>
  must(await db.from("units").upsert({ org_id: org.id, floor_id: floorId, name, color: unitColors[name] }, { onConflict: "floor_id,name" }).select().single());
const units = {};
for (const name of ["Open Workstations", "Lift Off Cabins", "Meeting Rooms"]) units[name] = await unit(gf.id, name);
const hot = await unit(ff.id, "Hot Desks");

const pct = (v, total) => Math.round((v / total) * 100000) / 1000;
const rows = geo.seats.map((s) => ({
  org_id: org.id,
  floor_id: gf.id,
  unit_id: units[s.unit].id,
  name: s.name,
  kind: s.kind ?? (s.unit === "Lift Off Cabins" ? "CABIN" : "DESK"),
  seat_plan_id: s.kind === "ROOM" ? null : s.unit === "Lift Off Cabins" ? plans["Lift Off Cabin (6 seats)"] : plans.Workstation,
  space_id: s.space ? spaces[s.space] ?? null : null,
  capacity: s.capacity ?? (s.unit === "Lift Off Cabins" ? 6 : 1),
  is_active: true,
  pos_x: pct(s.x, geo.width),
  pos_y: pct(s.y, geo.height),
  pos_w: pct(s.w, geo.width),
  pos_h: pct(s.h, geo.height),
}));
// A not-in-use desk, to show the status.
rows.find((r) => r.name === "WS_24").is_active = false;
must(await db.from("seats").upsert(rows, { onConflict: "floor_id,name" }).select("id"));
must(
  await db
    .from("seats")
    .upsert(
      Array.from({ length: 12 }, (_, i) => ({
        org_id: org.id,
        floor_id: ff.id,
        unit_id: hot.id,
        name: `HD_${String(i + 1).padStart(2, "0")}`,
        kind: "DESK",
        seat_plan_id: plans.Workstation,
        capacity: 1,
      })),
      { onConflict: "floor_id,name" },
    )
    .select("id"),
);

// A desk hand-over: Sutra Health keeps WS_19 to the end of this month, Krishi Kosh takes it from the 1st.
const todayIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const nextMonth = new Date(`${todayIST.slice(0, 7)}-01T00:00:00Z`);
nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
const firstNext = nextMonth.toISOString().slice(0, 10);
const lastThis = new Date(nextMonth.getTime() - 86400000).toISOString().slice(0, 10);
const startupId = Object.fromEntries(must(await db.from("startups").select("id, name").eq("org_id", org.id)).map((s) => [s.name, s.id]));
for (const [name, start, end] of [["Sutra Health Labs", `${todayIST.slice(0, 7)}-01`, lastThis], ["Krishi Kosh Agritech", firstNext, null]]) {
  const exists = must(await db.from("allotments").select("id").eq("startup_id", startupId[name]).eq("note", "Demo desk hand-over"));
  if (!exists.length)
    must(
      await db
        .from("allotments")
        .insert({ org_id: org.id, startup_id: startupId[name], seat_plan_id: plans.Workstation, quantity: 1, monthly_price: 6000, start_date: start, end_date: end, note: "Demo desk hand-over" })
        .select("id"),
    );
}

// Link the demo allotments to named seats.
const seatId = Object.fromEntries(must(await db.from("seats").select("id, name").eq("org_id", org.id)).map((s) => [s.name, s.id]));
const allotments = must(await db.from("allotments").select("id, quantity, start_date, startup:startups(name), plan:seat_plans(name)").eq("org_id", org.id));
const take = {
  "Vayu Mobility|Workstation": ["WS_01", "WS_02", "WS_03"],
  "Neer Water Labs|Workstation": ["WS_07", "WS_08", "WS_09", "WS_10", "WS_11", "WS_12"],
  "Neer Water Labs|Workstation|2": ["WS_13", "WS_14", "WS_15", "WS_16"],
  "Sutra Health Labs|Workstation": ["WS_19"],
  "Krishi Kosh Agritech|Workstation": ["WS_19"], // takes over Sutra's desk on the 1st
  "Pragati Foods|Lift Off Cabin (6 seats)": ["CAB_02"],
};
const seen = {};
for (const a of allotments.sort((x, y) => x.start_date.localeCompare(y.start_date))) {
  let key = `${a.startup.name}|${a.plan.name}`;
  seen[key] = (seen[key] ?? 0) + 1;
  if (seen[key] > 1) key = `${key}|${seen[key]}`;
  const names = take[key];
  if (!names) continue;
  await db.from("allotment_seats").delete().eq("allotment_id", a.id);
  must(await db.from("allotment_seats").insert(names.map((n) => ({ allotment_id: a.id, seat_id: seatId[n], org_id: org.id, during: "empty" }))).select("seat_id"));
}
console.log(`Floor map seeded: ${rows.length} seats on Block A · Ground Floor, 12 on First Floor.`);
