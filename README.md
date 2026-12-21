# IIMA Ventures Spaces

Workspace booking and incubation-credit management for IIMA Ventures (CIIE Initiatives) startups.
Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui · Supabase.

## Run it locally

Needs Node 20+ and Docker (for the local Supabase stack).

```bash
npm install
```

```bash
npx supabase start
```

`supabase start` applies the migrations and `supabase/seed.sql`, then prints the local API URL and keys.
Copy `.env.example` to `.env.local` and fill in `API_URL`, `ANON_KEY` and `SERVICE_ROLE_KEY` from that output.

```bash
node --env-file=.env.local scripts/seed-demo.mjs
```

```bash
npm run dev
```

Open http://127.0.0.1:3000 and sign in with a demo email:

| Email | Role |
| --- | --- |
| facility@iimaventures.test | Admin |
| founder@krishikosh.test | Founder (Launchpad) |
| member@krishikosh.test | Member |
| founder@sutrahealth.test | Founder (Drawing Board) |

Admins: Startups, Space inventory and Billing. Founders: Team and Credit ledger (with monthly statement).

Magic-link emails land in Mailpit at http://127.0.0.1:54324.

## Deploy (live link)

1. Create a project at supabase.com. Then link it and push the schema:

   ```bash
   npx supabase link --project-ref <your-project-ref>
   ```

   ```bash
   npx supabase db push
   ```

   Load the 5 starter spaces by running `supabase/seed.sql` in the dashboard's SQL editor.
2. In Supabase → Authentication → URL Configuration, set **Site URL** to your app URL and add
   `https://<your-app>/auth/callback` to **Redirect URLs**.
3. Import the GitHub repo into Vercel (Next.js is detected) and set the three variables from `.env.example`
   (Supabase → Project Settings → API).
4. Create the first admin (put the hosted project's URL and service-role key in `.env.local` first):

   ```bash
   node --env-file=.env.local scripts/create-admin.mjs you@iimaventures.org "Your Name"
   ```

   That admin then signs in and adds startups, founders and spaces from the app.

Hosted Supabase sends sign-in emails through a small shared mailer with tight hourly limits; connect your own SMTP
(Authentication → Emails) before inviting a whole cohort.

## Useful commands

- `npm run typecheck`: TypeScript check
- `npx supabase db reset`: rebuild the local database from migrations and seed
- `npx supabase gen types typescript > src/types/database.types.ts`: regenerate DB types after a schema change

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the schema, business rules and folder layout.
