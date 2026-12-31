import { DEMO } from "./config";

type WithOrg = { organization?: { slug: string } | null } | null | undefined;

/** True for people signed in to the public demo. */
export const inDemo = (profile: WithOrg) => profile?.organization?.slug === DEMO.slug;

/** What people see when they try something the demo turns off. */
export const DEMO_BLOCKED =
  "That's turned off in the demo (it would change sign-ins, send email or store files). Everything else works: try a booking, an allotment or an invoice.";
