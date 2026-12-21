// Create the MiyeeSpace Commander (super admin) on any Supabase project (local or hosted).
// Usage: node --env-file=.env.local scripts/create-admin.mjs you@example.com "Full Name"
// The Commander signs in at /login, then onboards organisations and their admins from the app.
import { createClient } from "@supabase/supabase-js";

const [email, fullName] = process.argv.slice(2);
if (!email || !fullName) {
  console.error('Usage: node --env-file=.env.local scripts/create-admin.mjs <email> "<full name>"');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

const db = createClient(url, key, { auth: { persistSession: false } });
const normalized = email.trim().toLowerCase();

let userId;
const created = await db.auth.admin.createUser({ email: normalized, email_confirm: true });
if (created.data.user) userId = created.data.user.id;
else if (created.error?.code === "email_exists") {
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  userId = data.users.find((u) => u.email === normalized)?.id;
}
if (!userId) throw created.error ?? new Error("Could not create the account");

const { error } = await db
  .from("users")
  .upsert({ id: userId, email: normalized, full_name: fullName, role: "SUPER_ADMIN", org_id: null, startup_id: null, is_active: true });
if (error) throw error;
console.log(`✓ ${normalized} is the Commander. Sign in at /login with this email.`);
