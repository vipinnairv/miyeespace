// The public demo: a made-up incubator anyone can open from "Try the demo".
// It is rebuilt from src/lib/demo/build.ts once a day.

export const DEMO = {
  slug: "demo-incubator",
  name: "Demo Incubator",
  /** Rebuild the demo when it is older than this. */
  maxAgeHours: 24,
  /** One sample PDF in the tenant-documents bucket that every demo KYC file points to. */
  sampleDocument: "demo/sample-document.pdf",
} as const;

export type DemoRole = "admin" | "staff" | "founder" | "member";

/** The accounts "Try the demo" signs in as. They have no password. */
export const DEMO_ACCOUNTS: Record<DemoRole, { email: string; name: string; label: string; blurb: string }> = {
  admin: { email: "demo.admin@example.com", name: "Meera Krishnan", label: "Incubator admin",
    blurb: "Run the whole centre: startups, floor plans, seats, approvals, invoices and reports." },
  staff: { email: "demo.staff@example.com", name: "Joseph D'Souza", label: "Staff",
    blurb: "The front desk: see who is in, book rooms for startups and check the calendar." },
  founder: { email: "demo.founder@example.com", name: "Ananya Rao", label: "Startup founder",
    blurb: "Nimbusgrid Energy's founder: book rooms, track credits, see invoices and upload KYC." },
  member: { email: "demo.member@example.com", name: "Kiran Shetty", label: "Team member",
    blurb: "A Nimbusgrid team member: book rooms within the team's free credits." },
};
export const DEMO_ROLES = Object.keys(DEMO_ACCOUNTS) as DemoRole[];

const IDS: Record<DemoRole | "finance", string> = {
  admin: "d3e0a000-0000-4000-8000-000000000001",
  staff: "d3e0a000-0000-4000-8000-000000000002",
  founder: "d3e0a000-0000-4000-8000-000000000003",
  member: "d3e0a000-0000-4000-8000-000000000004",
  finance: "d3e0a000-0000-4000-8000-000000000005",
};
/** Fixed ids, so the sign-in accounts survive every rebuild. */
export const demoUserId = (role: DemoRole | "finance") => IDS[role];

export const isDemoEmail = (email: string | null | undefined) =>
  Boolean(email && /@([a-z0-9-]+\.)*example\.com$/i.test(email.trim()));
