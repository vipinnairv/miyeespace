// Local demo data: the Commander, two organisations (to check they can't see
// each other), each with an admin, staff, startups, founders and members.
// Usage (local stack only):  node --env-file=.env.local scripts/seed-demo.mjs
// Sign in at /login or /o/<slug> with any email below and the password Demo@12345,
// or ask for an email link (it lands in Mailpit, http://127.0.0.1:54324).
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Refusing to seed demo data into a non-local project");

const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const year = new Date().getFullYear();
const DEMO_PASSWORD = "Demo@12345";
const thisMonth = new Date().toISOString().slice(0, 7) + "-01";

const orgs = [
  {
    org: { name: "Demo Incubator", slug: "demo", tagline: "Startup incubator · Ahmedabad", city: "Ahmedabad",
           contact_email: "hello@demo-incubator.test", login_message: "Book meeting rooms, booths and the boardroom.",
           state: "Gujarat (24)", address: "1 Campus Road" },
    startups: [
      { name: "Krishi Kosh Agritech", tier: "LAUNCHPAD", contract_start: `${year - 1}-07-01`, contract_end: `${year + 1}-06-30` },
      { name: "Sutra Health Labs", tier: "DRAWING_BOARD", contract_start: `${year}-01-01`, contract_end: `${year + 1}-12-31` },
      { name: "Vayu Mobility", tier: "LIFTOFF", contract_start: `${year - 1}-01-01`, contract_end: `${year + 1}-12-31`,
        tenant_code: "AMD201", legal_name: "Vayu Mobility Private Limited", billing_address: "12 Science City Road, Ahmedabad 380060",
        state: "Gujarat (24)", billing_email: "accounts@vayu.test" },
    ],
    people: [
      { email: "facility@miyeespace.test", full_name: "Facility Admin", role: "ADMIN" },
      { email: "staff@miyeespace.test", full_name: "Meera Staff", role: "STAFF" },
      { email: "founder@krishikosh.test", full_name: "Ananya Mehta", role: "FOUNDER", startup: "Krishi Kosh Agritech" },
      { email: "member@krishikosh.test", full_name: "Rohan Desai", role: "MEMBER", startup: "Krishi Kosh Agritech" },
      { email: "founder@sutrahealth.test", full_name: "Kavya Iyer", role: "FOUNDER", startup: "Sutra Health Labs" },
      { email: "founder@vayu.test", full_name: "Arjun Patel", role: "FOUNDER", startup: "Vayu Mobility" },
    ],
    // Second building, seat plans and allotments (free credits follow seats)
    extra: async (orgId, startupId) => {
      const { data: main } = await db.from("properties").select("id").eq("org_id", orgId).eq("name", "Main campus").maybeSingle();
      if (main) {
        await db.from("properties").update({ name: "Main Building", credit_value: 500, credit_rule: "SEAT_BANDS" }).eq("id", main.id);
      }
      const { data: props, error: pErr } = await db
        .from("properties")
        .upsert(
          [{ org_id: orgId, name: "Annexe", credit_value: 600, credit_rule: "PER_SEAT", credits_per_seat: 2, address: "Annexe, Ahmedabad" }],
          { onConflict: "org_id,name" },
        )
        .select("id, name");
      if (pErr) throw pErr;
      const annexe = props[0].id;
      const { data: mainProp } = await db.from("properties").select("id").eq("org_id", orgId).eq("name", "Main Building").single();
      await db.from("spaces").update({ external_hourly_rate: 2000, external_min_hours: 3, location: "GF, Block A" }).eq("org_id", orgId).eq("name", "Boardroom");
      await db.from("spaces").update({ external_hourly_rate: 1000, location: "GF, Block A", description: "8 seater meeting room" }).eq("org_id", orgId).eq("name", "Meeting Room A");
      await db.from("spaces").upsert(
        [{ org_id: orgId, property_id: annexe, name: "GS 1", category: "MEETING_ROOM", capacity: 6, hourly_credit_cost: 1, location: "GF", description: "6 seater meeting room" }],
        { onConflict: "org_id,name" },
      );
      const { data: plans, error: spErr } = await db
        .from("seat_plans")
        .upsert(
          [
            { org_id: orgId, property_id: mainProp.id, name: "Workstation", seats: 1, monthly_price: 6000 },
            { org_id: orgId, property_id: mainProp.id, name: "Lift Off Cabin (6 seats)", seats: 6, monthly_price: 42000 },
            { org_id: orgId, property_id: annexe, name: "North Star (22 seats)", seats: 22, monthly_price: 154000 },
          ],
          { onConflict: "property_id,name" },
        )
        .select("id, name");
      if (spErr) throw spErr;
      const plan = Object.fromEntries(plans.map((p) => [p.name, p.id]));
      const vayu = startupId["Vayu Mobility"];
      await db.from("allotments").delete().eq("startup_id", vayu);
      const { error: aErr } = await db.from("allotments").insert([
        { org_id: orgId, startup_id: vayu, seat_plan_id: plan["Workstation"], quantity: 3, monthly_price: 6000, start_date: `${year - 1}-01-01` },
        { org_id: orgId, startup_id: vayu, seat_plan_id: plan["North Star (22 seats)"], quantity: 1, monthly_price: 154000, start_date: `${year - 1}-01-01` },
      ]);
      if (aErr) throw aErr;
      console.log(`  + properties Main Building / Annexe, 3 seat plans, Vayu Mobility allotted 25 seats (${thisMonth})`);
    },
  },
  {
    org: { name: "Other Campus Hub", slug: "other", brand_color: "#7c3aed", city: "Pune" },
    startups: [{ name: "Other Robotics", tier: "LIFTOFF", contract_start: `${year}-01-01`, contract_end: `${year + 1}-12-31` }],
    people: [
      { email: "admin@othercampus.test", full_name: "Other Admin", role: "ADMIN" },
      { email: "founder@otherrobotics.test", full_name: "Other Founder", role: "FOUNDER", startup: "Other Robotics" },
    ],
  },
];

const { data: existing } = await db.auth.admin.listUsers({ perPage: 1000 });
async function person(p, orgId, startupId) {
  let user = existing?.users.find((u) => u.email === p.email);
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({ email: p.email, email_confirm: true, password: DEMO_PASSWORD });
    if (error) throw error;
    user = data.user;
  } else {
    await db.auth.admin.updateUserById(user.id, { password: DEMO_PASSWORD });
  }
  const { error } = await db.from("users").upsert({
    id: user.id, email: p.email, full_name: p.full_name, role: p.role, org_id: orgId, startup_id: startupId ?? null,
  });
  if (error) throw error;
  console.log(`✓ ${p.role.padEnd(11)} ${p.email}`);
}

await person({ email: "commander@miyeespace.test", full_name: "MiyeeSpace Commander", role: "SUPER_ADMIN" }, null, null);

for (const { org, startups, people, extra } of orgs) {
  const { data: saved, error } = await db.from("organizations").upsert(org, { onConflict: "slug" }).select("id").single();
  if (error) throw error;
  await db.rpc("add_starter_spaces", { p_org: saved.id });
  const { data: savedStartups, error: sErr } = await db
    .from("startups")
    .upsert(startups.map((s) => ({ ...s, org_id: saved.id })), { onConflict: "org_id,name" })
    .select("id, name");
  if (sErr) throw sErr;
  const startupId = Object.fromEntries(savedStartups.map((s) => [s.name, s.id]));
  console.log(`— ${org.name} (/o/${org.slug})`);
  for (const p of people) await person(p, saved.id, p.startup ? startupId[p.startup] : null);
  if (extra) await extra(saved.id, startupId);
}
