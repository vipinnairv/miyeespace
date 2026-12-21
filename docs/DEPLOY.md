# Deploy: Supabase (database + sign-in) and Cloudflare Workers (website)

Everything below happens in the browser. Nothing to install.

## 1. Database on Supabase

1. Create a free account at supabase.com and a **New project** (region: Mumbai is closest to Ahmedabad).
   Save the database password somewhere safe.
2. Open **SQL Editor** in the project. Run these files from the repo **one at a time, in this order**
   (open each on GitHub, copy all of it, paste, click **Run**):
   1. `supabase/migrations/20261221000000_init_schema.sql`
   2. `supabase/migrations/20261222000000_booking_time_columns.sql`
   3. `supabase/migrations/20261223000000_team_and_billing.sql`
   4. `supabase/seed.sql` (the 5 starter spaces)

   Each should finish with "Success. No rows returned".
3. Open **Project Settings → API keys** (older projects: **Settings → API**) and note three values:
   - Project URL (`https://<ref>.supabase.co`)
   - publishable key (older projects: `anon` key)
   - secret key (older projects: `service_role` key). This one is a password for your whole database: never paste
     it in chat, email or code.

## 2. Website on Cloudflare Workers

1. In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**. Connect GitHub and pick
   `vipinnairv/miyeespace`, branch `main`.
2. Settings on the import screen:
   - **Project / Worker name:** `iima-ventures-spaces` (must match `name` in `wrangler.jsonc`)
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - **Build variables:**
     - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the publishable (anon) key
3. Deploy. When it finishes, Cloudflare shows the address, e.g.
   `https://iima-ventures-spaces.<your-account>.workers.dev`.
4. In the Worker: **Settings → Variables and Secrets → Add**:
   - `SUPABASE_SERVICE_ROLE_KEY`, type **Secret**, value = the secret (service_role) key.
   - Also add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as plain text with the same values as above.

   Then redeploy (**Deployments → … → Retry deployment**) so the worker picks them up.

## 3. Tell Supabase about the website address

Supabase → **Authentication → URL Configuration**:
- **Site URL:** your workers.dev address
- **Redirect URLs → Add:** `https://<your-workers-address>/**`

Without this, sign-in links send people back to the wrong place.

## 4. Create the first admin

1. Supabase → **Authentication → Users → Add user → Create new user**: enter the admin's email, tick
   **Auto Confirm User**, leave the password empty.
2. SQL Editor, replace the email and name, then Run:

   ```sql
   insert into public.users (id, full_name, email, role)
   select id, 'Your Name', email, 'ADMIN'
   from auth.users
   where email = 'you@example.com';
   ```

3. Open the site, sign in with that email, and use **Startups**, **Space inventory** and **Billing** to set things up.
   Set the overage rate on the Billing page before the first statements.

## Costs and limits to know

- **Cloudflare Workers free plan:** 100,000 requests a day, but only 10 ms of CPU per request. Most pages wait on the
  database (which doesn't count), but if some pages show **Error 1102**, move to the Workers Paid plan.
  The app's compressed size is about 1.4 MiB, inside the free plan's size limit.
- **Supabase free plan:** 500 MB database, plenty for this app. Free projects pause after about a week with no database
  activity (Supabase emails first; opening the project un-pauses it).
- **Sign-in emails:** Supabase's built-in sender allows only a few per hour. Before inviting a whole cohort, add your
  own email service under **Authentication → Emails → SMTP Settings**.
