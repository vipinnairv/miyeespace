# Deploy: Supabase (database + sign-in) and Cloudflare Workers (website)

Everything below happens in the browser. Nothing to install.

## 1. Database on Supabase

1. Create a free account at supabase.com and a **New project** (region: South Asia, Mumbai).
   Save the database password somewhere safe.
2. Open **SQL Editor** in the project, click **+ New query**, paste all of `supabase/setup.sql`
   (on GitHub: open the file, click **Copy raw file**) and click **Run**. It should end with
   "Success. No rows returned". That one file holds the 3 migrations and the 5 starter spaces, in order.
   It deletes and rebuilds the MiyeeSpace tables, so use it only on a new project.
   After changing a migration or the seed, rebuild it with `scripts/build-setup-sql.sh`.
3. Open **Project Settings → API keys** (older projects: **Settings → API**) and note three values:
   - Project URL (`https://<ref>.supabase.co`)
   - publishable key (older projects: `anon` key)
   - secret key (older projects: `service_role` key). This one is a password for your whole database: never paste
     it in chat, email or code.

## 2. Website on Cloudflare Workers

1. In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**. Connect GitHub and pick
   `vipinnairv/miyeespace`, branch `main`.
2. Settings on the import screen:
   - **Project / Worker name:** `miyeespace` (must match `name` in `wrangler.jsonc`)
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - **Build variables:**
     - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the publishable (anon) key
3. Deploy. When it finishes, Cloudflare shows the address, e.g.
   `https://miyeespace.<your-account>.workers.dev`.
4. In the Worker: **Settings → Variables and Secrets → Add**:
   - `SUPABASE_SERVICE_ROLE_KEY`, type **Secret**, value = the secret (service_role) key.
   - Also add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as plain text with the same values as above.

   Then redeploy (**Deployments → … → Retry deployment**) so the worker picks them up.

## 3. Tell Supabase about the website address

Supabase → **Authentication → URL Configuration**:
- **Site URL:** your workers.dev address
- **Redirect URLs → Add:** `https://<your-workers-address>/**`

Without this, sign-in links send people back to the wrong place.

## 4. Create the Commander (you, the MiyeeSpace super admin)

1. Supabase → **Authentication → Users → Add user → Create new user**: enter your email, tick
   **Auto Confirm User**.
2. SQL Editor, replace the email and name, then Run:

   ```sql
   insert into public.users (id, full_name, email, role)
   select id, 'Your Name', email, 'SUPER_ADMIN'
   from auth.users
   where email = 'you@example.com';
   ```

3. Sign in at `/login`. You land on **Commander**:
   - **Enquiries** lists requests from the public form at `/request-access`.
   - **Organisations → New organisation** (or **Create organisation** on an enquiry) sets up an incubator or
     co-working space, its first admin and, optionally, 5 starter rooms.
4. Send the organisation's admin their sign-in link, `https://<site>/o/<link-name>`. From **Settings & branding**
   they add their logo, colours and welcome text (this is their sign-in page), set tier credits and GST, then add
   startups (one by one, **Bulk upload** from a CSV, or by approving **Join requests**) and their own staff under
   **People & access**.

## Upgrading a site set up before organisations existed

Run `supabase/setup.sql` again in the SQL Editor (it rebuilds every table, so only do this while there is no real
data), then run the SQL in step 4.2 to make yourself the Commander.

## Costs and limits to know

- **Cloudflare Workers free plan:** 100,000 requests a day, but only 10 ms of CPU per request. Most pages wait on the
  database (which doesn't count), but if some pages show **Error 1102**, move to the Workers Paid plan.
  The app's compressed size is about 1.5 MiB, inside the free plan's size limit.
- **Supabase free plan:** 500 MB database, plenty for this app. Free projects pause after about a week with no database
  activity (Supabase emails first; opening the project un-pauses it).
- **Sign-in emails:** Supabase's built-in sender allows only a few per hour. Before inviting a whole cohort, add your
  own email service under **Authentication → Emails → SMTP Settings**.
