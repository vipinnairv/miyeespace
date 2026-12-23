// Optional, local only: six months of history for the Reports pages.
// Run after scripts/seed-demo.mjs:
//   node --env-file=.env.local scripts/seed-demo-history.mjs
// Adds building sizes (units per seat plan), two more startups with seats,
// confirmed bookings in the previous six months, and a few real bookings this
// week made through the app's booking function (the history itself never
// touches the current month, so this month's numbers stay as the app makes them).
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
const admin = must(await db.from("users").select("id").eq("email", "facility@miyeespace.test").single());
const plans = must(await db.from("seat_plans").select("id, name, monthly_price").eq("org_id", org.id));
const plan = Object.fromEntries(plans.map((p) => [p.name, p]));
const units = { Workstation: 40, "Lift Off Cabin (6 seats)": 4, "North Star (22 seats)": 3 };
for (const [name, n] of Object.entries(units)) await db.from("seat_plans").update({ units_total: n }).eq("id", plan[name].id);

// Today in IST, and the first day of a month n months back.
const todayIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const monthBack = (n) => {
  const d = new Date(`${todayIST.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 10);
};
const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Two more startups: one holding a cabin with a contract ending soon and no billing details,
// one that took workstations four months ago.
const year = Number(todayIST.slice(0, 4));
const more = must(
  await db
    .from("startups")
    .upsert(
      [
        { org_id: org.id, name: "Pragati Foods", tier: "LAUNCHPAD", contract_start: `${year - 1}-04-01`, contract_end: addDays(todayIST, 45) },
        { org_id: org.id, name: "Neer Water Labs", tier: "DRAWING_BOARD", contract_start: monthBack(4), contract_end: `${year + 1}-12-31`,
          tenant_code: "AMD203", legal_name: "Neer Water Labs LLP", billing_address: "7 River Road, Ahmedabad", billing_email: "accounts@neer.test" },
      ],
      { onConflict: "org_id,name" },
    )
    .select("id, name"),
);
const sid = Object.fromEntries(more.map((s) => [s.name, s.id]));
await db.from("allotments").delete().in("startup_id", Object.values(sid));
must(
  await db.from("allotments").insert([
    { org_id: org.id, startup_id: sid["Pragati Foods"], seat_plan_id: plan["Lift Off Cabin (6 seats)"].id, quantity: 1,
      monthly_price: plan["Lift Off Cabin (6 seats)"].monthly_price, start_date: `${year - 1}-04-01` },
    { org_id: org.id, startup_id: sid["Neer Water Labs"], seat_plan_id: plan["Workstation"].id, quantity: 6,
      monthly_price: plan["Workstation"].monthly_price, start_date: monthBack(4) },
    { org_id: org.id, startup_id: sid["Neer Water Labs"], seat_plan_id: plan["Workstation"].id, quantity: 4,
      monthly_price: plan["Workstation"].monthly_price, start_date: addDays(monthBack(2), 14) },
  ]),
);

// Bookings in the previous six months: startups, the organisation's team and outside parties.
const vayu = must(await db.from("startups").select("id").eq("org_id", org.id).eq("name", "Vayu Mobility").single());
const spaces = must(
  await db.from("spaces").select("id, name, hourly_credit_cost, external_hourly_rate, property:properties(credit_value)").eq("org_id", org.id).eq("is_bookable", true),
);
const room = Object.fromEntries(spaces.map((s) => [s.name, s]));
await db.from("bookings").delete().eq("org_id", org.id).like("purpose", "History:%");

let seed = 7;
const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const rows = [];
const who = [
  { startup: vayu.id, label: "Vayu" },
  { startup: sid["Neer Water Labs"], label: "Neer" },
  { startup: sid["Pragati Foods"], label: "Pragati" },
  { startup: null, label: "Team" },
  { external: "Visiting investors", label: "Outside" },
];
const roomsUsed = ["Meeting Room A", "GS 1", "Telephone Booth 1", "Boardroom", "Conference Hall"].filter((n) => room[n]);
for (let back = 6; back >= 1; back--) {
  const month = monthBack(back);
  const busy = new Set();
  const count = 28 + back * 4; // busier recently? no: a gentle rise towards the present
  for (let i = 0; i < 60 - count / 2; i++) {
    const day = addDays(month, Math.floor(rand() * 27));
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (dow === 0 && rand() < 0.8) continue; // quiet Sundays
    const peak = rand() < 0.6;
    const startHour = peak ? 10 + Math.floor(rand() * 5) : 8 + Math.floor(rand() * 12);
    const hours = Math.min(1 + Math.floor(rand() * 3), 21 - startHour);
    const name = roomsUsed[Math.floor(rand() * roomsUsed.length)];
    const sp = room[name];
    const key = `${sp.id}${day}`;
    if (busy.has(key)) continue; // one booking per room per day keeps clear of overlaps
    busy.add(key);
    const w = who[Math.floor(rand() * who.length)];
    if (w.external && !sp.external_hourly_rate) continue;
    const rate = Number(sp.property?.credit_value ?? 500);
    const credits = w.external ? 0 : hours * Number(sp.hourly_credit_cost);
    const isStartup = !!w.startup;
    const overage = isStartup && rand() < 0.25 ? Math.min(credits, 1 + Math.floor(rand() * 4)) : 0;
    const start = new Date(`${day}T${String(startHour).padStart(2, "0")}:00:00+05:30`);
    const end = new Date(start.getTime() + hours * 3_600_000);
    rows.push({
      org_id: org.id,
      space_id: sp.id,
      startup_id: isStartup ? w.startup : null,
      user_id: admin.id,
      during: `[${start.toISOString()},${end.toISOString()})`,
      purpose: `History: ${w.label} meeting`,
      status: "APPROVED",
      credits_used: isStartup ? credits : 0,
      overage_credits: overage,
      rate_per_credit: w.external ? 0 : rate,
      amount: w.external ? hours * Number(sp.external_hourly_rate) : credits * rate,
      external_name: w.external ?? null,
    });
  }
}
must(await db.from("bookings").insert(rows));
console.log(`✓ units set, 2 more startups, ${rows.length} past bookings over 6 months`);

// This week: real bookings made through the app's own booking function, so free
// credits, approvals and charges work exactly as they do for real users.
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
async function as(email) {
  const c = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: "Demo@12345" });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}
const at = (day, hour) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00+05:30`).toISOString();
const week = [
  // [who, room, day offset from today, start hour, hours, purpose, book-for]
  ["founder@vayu.test", "Meeting Room A", 0, 10, 2, "Investor call prep"],
  ["founder@vayu.test", "Telephone Booth 1", 0, 15, 1, "Customer call"],
  ["founder@sutrahealth.test", "GS 1", 0, 11, 2, "Hiring interviews"],
  ["staff@miyeespace.test", "Conference Hall", 1, 14, 3, "Demo day rehearsal", { org: true }],
  ["founder@vayu.test", "Meeting Room A", 1, 11, 1, "Weekly team review"],
  ["founder@krishikosh.test", "GS 1", 1, 10, 2, "Farmer partner meeting"],
  ["founder@vayu.test", "Boardroom", 2, 16, 2, "Board meeting"],
  ["staff@miyeespace.test", "Meeting Room A", 2, 12, 2, "Mentor session", { external: "Visiting mentors" }],
  ["founder@sutrahealth.test", "Telephone Booth 1", 3, 9, 1, "Doctor interviews"],
  ["founder@krishikosh.test", "Meeting Room A", 3, 15, 2, "Product planning"],
];
let made = 0;
const clients = {};
for (const [email, roomName, offset, hour, hours, purpose, forWho] of week) {
  const sp = room[roomName];
  if (!sp) continue;
  clients[email] ??= await as(email);
  const day = addDays(todayIST, offset);
  const { error } = await clients[email].rpc("create_booking", {
    p_space_id: sp.id,
    p_start: at(day, hour),
    p_end: at(day, hour + hours),
    p_purpose: purpose,
    p_av_requirements: {},
    p_startup_id: forWho?.org ? null : undefined,
    p_external_name: forWho?.external,
  });
  if (error) console.warn(`  skipped ${purpose}: ${error.message}`);
  else made++;
}
console.log(`✓ ${made} bookings this week`);
