// Local demo data: the Commander, two organisations (to check they can't see
// each other), each with an admin, staff, startups, founders and members.
// Usage (local stack only):  node --env-file=.env.local scripts/seed-demo.mjs
// Sign in at /login or /o/<slug> with any email below; magic links land in Mailpit (http://127.0.0.1:54324).
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Refusing to seed demo data into a non-local project");

const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const year = new Date().getFullYear();

const orgs = [
  {
    org: { name: "Demo Incubator", slug: "demo", tagline: "Startup incubator · Ahmedabad", city: "Ahmedabad",
           contact_email: "hello@demo-incubator.test", login_message: "Book meeting rooms, booths and the boardroom." },
    startups: [
      { name: "Krishi Kosh Agritech", tier: "LAUNCHPAD", contract_start: `${year - 1}-07-01`, contract_end: `${year + 1}-06-30` },
      { name: "Sutra Health Labs", tier: "DRAWING_BOARD", contract_start: `${year}-01-01`, contract_end: `${year + 1}-12-31` },
    ],
    people: [
      { email: "facility@miyeespace.test", full_name: "Facility Admin", role: "ADMIN" },
      { email: "staff@miyeespace.test", full_name: "Meera Staff", role: "STAFF" },
      { email: "founder@krishikosh.test", full_name: "Ananya Mehta", role: "FOUNDER", startup: "Krishi Kosh Agritech" },
      { email: "member@krishikosh.test", full_name: "Rohan Desai", role: "MEMBER", startup: "Krishi Kosh Agritech" },
      { email: "founder@sutrahealth.test", full_name: "Kavya Iyer", role: "FOUNDER", startup: "Sutra Health Labs" },
    ],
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
    const { data, error } = await db.auth.admin.createUser({ email: p.email, email_confirm: true });
    if (error) throw error;
    user = data.user;
  }
  const { error } = await db.from("users").upsert({
    id: user.id, email: p.email, full_name: p.full_name, role: p.role, org_id: orgId, startup_id: startupId ?? null,
  });
  if (error) throw error;
  console.log(`✓ ${p.role.padEnd(11)} ${p.email}`);
}

await person({ email: "commander@miyeespace.test", full_name: "MiyeeSpace Commander", role: "SUPER_ADMIN" }, null, null);

for (const { org, startups, people } of orgs) {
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
}
