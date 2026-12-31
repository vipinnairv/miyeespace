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

## Upgrading a live site to properties, seat rent and invoices (keeps your data)

If your site is already running with real startups and bookings, **don't** run `setup.sql` again (it deletes
everything). Instead:

1. In Supabase, open **SQL Editor → + New query**, paste all of `supabase/upgrade-phase4.sql` and click **Run**, once.
   It runs as one step: if anything fails, nothing changes. It adds properties, seat plans, seat allotments, tenant
   billing details, rupee prices on rooms and bookings, invoices and room photos. Each organisation gets one property
   called "Main campus" (rename it later), priced at the overage rate it had set, or ₹500 a credit if none.
2. Deploy the new code (merge into `main`; Cloudflare rebuilds on its own).
3. Then, as the organisation admin:
   - **Properties & pricing:** rename "Main campus", add other buildings, set ₹ per credit and the free-credit rule
     (hours per seat, or seat bands), and add seat plans (Workstation, 6-seat cabin…) with monthly rent.
   - **Space inventory:** put each room in its property; add photos, location, outside-party rate and day rates.
   - **Startups:** fill in tenant code and billing details, and allot seat plans. Free meeting-room credits then follow
     the seats automatically.
   - **Settings & branding:** invoice prefix (for example `INV`, giving `INV/2026-27/0001`), payment terms and your state.
   - **Invoices:** each month, *Make drafts* for seat rent and for meeting-room usage, check them, then *Issue*.

Everyone can now sign in with a password. You never need the Supabase dashboard for people: **New organisation**
has a *First password* box for the admin, **Add person** has one too, and **Set password** next to a person gives them
a new one if they forget it (the Commander for organisation admins, admins for their organisation, founders for their
members). Share passwords privately; people can change theirs under **My account**. People without one use **No password yet? Email me a sign-in link** on the
sign-in page, then set one under **My account**. Admins can also give a first password when adding a person.

## Upgrading a live site to Reports

Run `supabase/upgrade-reports.sql` once in the SQL Editor **before** deploying the Reports code (it adds one optional
column, "units in building", to seat plans; it keeps all data and is safe to run again). Then, under **Properties &
pricing**, set **Units in building** on each seat plan (e.g. 40 workstations, 3 North Star suites) so the Occupancy
report can show vacant units and occupancy %.

## Upgrading a live site to Floors & the Floor Map

Run `supabase/upgrade-floors.sql` once in the SQL Editor **before** deploying the code (it adds buildings, floors,
units, seats, seat-wise allotments and a `floor-plans` storage bucket; it keeps all data and is safe to run again).
Then, as the organisation admin:

1. **Floors & seats → Import from Excel:** upload the Sub-Units (and Units) listing from your current software, or add
   buildings, floors, units and seats by hand. Seats whose type matches a seat plan name get that plan's rent.
2. On each floor, make the plan one of two ways:
   - **From CAD drawing (DXF):** in AutoCAD, *Save As → AutoCAD DXF*, then choose the file. It is read in the browser:
     pick the layers to show, and labels such as `WS_01`, `CAB-03` or `MR 1` (text or block attributes) become seats,
     placed in the desk, cabin or room outline around them. Upload a new DXF any time; seats with the same names move.
   - **From image (PNG/JPG):** upload an export of the plan, then **Place seats on plan** by hand ("Fill an area with a
     unit" lays out a whole hall in one drag), or press **Find seats with AI** (see below).
3. Allot named seats from each startup's page. Existing quantity-only allotments keep working as they are.

## Upgrading a live site to tenants, documents, consumption, notes and payments

Run `supabase/upgrade-floors.sql` first if you haven't, then `supabase/upgrade-tenants.sql` once in the SQL Editor
**before** deploying the code. It adds company & lease details, rent escalation, security deposit schedules, KYC
document checklists (with a private `tenant-documents` storage bucket), credit terms and discounts, consumption,
manual invoices, credit / debit notes (their own number series) and payments. It keeps all data, marks the startups
you already have as lease-approved, and is safe to run again. Then, as the organisation admin:

1. **Import from Excel:** upload your tenant master (company details, PAN/TAN/CIN, contacts), meeting room settings
   (rates, Public/Private, colour) and, if you want past charges, the consumption export. Tick "Check only" first.
2. On each startup, fill in **Company & KYC** and **Lease**, then press **Approve lease**. Changing lease terms later
   clears the approval so a second person can check it.
3. **Documents:** review the checklist (Settings for each startup's needs; add your own document types). Founders
   upload from their own Documents page.
4. Month end: **Consumption → Push bookings to consumption**, add any other charges, then **Invoices → Make drafts**
   (Contracted and Consumption), issue them and **Print all issued** to save the month as one PDF.
5. Record what comes in on **Payments** (with TDS); each startup's **Account** tab shows its statement.

## Upgrading a live site to the activity log and faster access rules

Run `supabase/upgrade-activity.sql` once in the SQL Editor, before or after deploying the code. It keeps all data and is
safe to run again. From then on **Activity log** (admins only) shows who added, changed or removed invoices, payments,
deposits, allotments, charges, startups, people, prices and settings. Changes made earlier can't be shown. The same file
makes the database's access checks quicker; who can see what stays the same.

## Turning on notification emails (optional)

MiyeeSpace can email: new access requests (to you), join requests and bookings to approve (to the organisation's
admins), booking decisions (to whoever booked) and join approvals (to the founder). Nothing is sent until this is set up:

1. Create an account at <https://resend.com> (free: 100 emails a day, 3,000 a month), choose **Domains → Add domain**, and
   add the DNS records it shows to your domain. Wait for **Verified**.
2. **API keys → Create**, with **Sending access** only.
3. In Cloudflare: **Workers & Pages → miyeespace → Settings → Variables and secrets → Add**: `RESEND_API_KEY` as a
   **Secret**, and `EMAIL_FROM` as text, e.g. `MiyeeSpace <notify@your-domain>`. Then **Deploy**.

The public demo never sends email. Failed sends appear in the Worker's logs and never block a booking or request.

## Backups

- **In the app:** an admin can use **Settings → Download backup** for one Excel file with all of the organisation's records.
  Uploaded files are not in it. Download one every month and keep it somewhere safe.
- **Supabase:** the free plan has no automatic backups. The Pro plan keeps daily backups for 7 days.

## Tests

`npm test` checks the money, credit, date, Excel and email rules. `npm run test:db` builds a throwaway database (it needs a
local Postgres) and checks that organisations can't see each other's data and that the activity log works. GitHub runs
both, plus the type check and the build, on every pull request and every change to `main`.

## Turning on the AI seat finder (optional)

**Find seats with AI** sends a floor's plan image to Claude (Anthropic) and suggests a box for each desk, cabin and
room, with the label written on it. Nothing is saved until an admin checks and saves. To turn it on:

1. Get an API key at <https://platform.claude.com> (Settings → API keys) and add billing credit there.
2. In Cloudflare: **Workers & Pages → miyeespace → Settings → Variables and secrets → Add**, type **Secret**, name
   `ANTHROPIC_API_KEY`, paste the key, **Deploy**. The button appears on each floor that has a plan image.

It uses the `claude-opus-5-6` model, which needs your Anthropic organisation's standard 30-day data retention (it
isn't available under zero data retention). Each run costs roughly US$0.05–0.30 depending on the plan, billed by
Anthropic. Plan images are sent to Anthropic only when an admin presses the button.

## Costs and limits to know

- **Cloudflare Workers free plan:** 100,000 requests a day, but only 10 ms of CPU per request. Most pages wait on the
  database (which doesn't count), but if some pages show **Error 1102**, move to the Workers Paid plan.
  The app's compressed size is about 2 MiB, inside the free plan's 3 MiB limit.
- **Supabase free plan:** 500 MB database, plenty for this app. Free projects pause after about a week with no database
  activity (Supabase emails first; opening the project un-pauses it).
- **Sign-in emails:** Supabase's built-in sender allows only a few per hour. Before inviting a whole cohort, add your
  own email service under **Authentication → Emails → SMTP Settings**.
