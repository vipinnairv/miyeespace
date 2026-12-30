# MiyeeSpace

Workspace booking and incubation-credit management for MiyeeSpace startups.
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

Open http://127.0.0.1:3000 and sign in with a demo email and the password `Demo@12345`:

| Email | Role |
| --- | --- |
| facility@miyeespace.test | Admin |
| founder@krishikosh.test | Founder (Launchpad) |
| member@krishikosh.test | Member |
| founder@sutrahealth.test | Founder (Drawing Board) |
| founder@vayu.test | Founder with 25 seats across two properties |
| staff@miyeespace.test | Staff |

Admins: Startups (with Company & KYC, Lease, Rent & credits, Security deposit, Documents and Account tabs),
Documents, Space inventory, Floors & seats, Properties & pricing, Invoices, Consumption, Payments, Room usage,
Reports and Import from Excel. Founders: Documents, Team, Credit ledger and Invoices. Everyone: Book a space, Booking calendar and My account.

Before going live, fill in your company details (address, contact email, Grievance Officer, founder note) in
`src/lib/company.ts`; they appear on the About and legal pages.

For the Reports pages and a busy calendar, add six months of history and this week's bookings: `node --env-file=.env.local scripts/seed-demo-history.mjs`.
Then for a demo floor map (an illustrative plan with seats placed and allotted): `node --env-file=.env.local scripts/seed-demo-floors.mjs`.
And for company, lease, deposit, credit terms and KYC documents on the demo startups: `node --env-file=.env.local scripts/seed-demo-tenants.mjs`.

Sign-in link and password-reset emails land in Mailpit at http://127.0.0.1:54324.

## Deploy (live link)

The website runs on **Cloudflare Workers** and the database and sign-in on **Supabase**, both with free plans.
Step-by-step, browser-only instructions: [docs/DEPLOY.md](docs/DEPLOY.md).

To try the Cloudflare build locally (uses `.dev.vars` for `SUPABASE_SERVICE_ROLE_KEY`):

```bash
npm run cf:preview
```

## Useful commands

- `npm run typecheck`: TypeScript check
- `npx supabase db reset`: rebuild the local database from migrations and seed
- `npx supabase gen types typescript > src/types/database.types.ts`: regenerate DB types after a schema change

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the schema, business rules and folder layout.
