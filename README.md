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
