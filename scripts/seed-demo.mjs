// Local demo data: one admin, two startups with founders/members.
// Usage (local stack only):  node --env-file=.env.local scripts/seed-demo.mjs
// Sign in at /login with any email below; the magic link lands in Mailpit (http://127.0.0.1:54324).
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Refusing to seed demo data into a non-local project");

const db = createClient(url, serviceKey, { auth: { persistSession: false } });

const year = new Date().getFullYear();
const startups = [
  { name: "Krishi Kosh Agritech", tier: "LAUNCHPAD", contract_start: `${year - 1}-07-01`, contract_end: `${year + 1}-06-30` },
  { name: "Sutra Health Labs", tier: "DRAWING_BOARD", contract_start: `${year}-01-01`, contract_end: `${year + 1}-12-31` },
];

const people = [
  { email: "facility@iimaventures.test", full_name: "Facility Admin", role: "ADMIN", startup: null },
  { email: "founder@krishikosh.test", full_name: "Ananya Mehta", role: "FOUNDER", startup: "Krishi Kosh Agritech" },
  { email: "member@krishikosh.test", full_name: "Rohan Desai", role: "MEMBER", startup: "Krishi Kosh Agritech" },
  { email: "founder@sutrahealth.test", full_name: "Kavya Iyer", role: "FOUNDER", startup: "Sutra Health Labs" },
];

const { data: savedStartups, error: sErr } = await db
  .from("startups")
  .upsert(startups, { onConflict: "name" })
  .select("id, name");
if (sErr) throw sErr;
const startupId = Object.fromEntries(savedStartups.map((s) => [s.name, s.id]));

const { data: existing } = await db.auth.admin.listUsers({ perPage: 1000 });
for (const p of people) {
  let user = existing?.users.find((u) => u.email === p.email);
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({ email: p.email, email_confirm: true });
    if (error) throw error;
    user = data.user;
  }
  const { error } = await db.from("users").upsert({
    id: user.id,
    email: p.email,
    full_name: p.full_name,
    role: p.role,
    startup_id: p.startup ? startupId[p.startup] : null,
  });
  if (error) throw error;
  console.log(`✓ ${p.role.padEnd(7)} ${p.email}`);
}
