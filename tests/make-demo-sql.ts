/** Prints the SQL that rebuilds the demo incubator, as the app does, for the database tests. */
import { buildDemoPayload } from "@/lib/demo/build";

process.stdout.write(`select public.demo_reset('demo-incubator', $demo$${JSON.stringify(buildDemoPayload("http://localhost"))}$demo$::jsonb, '0 seconds');\n`);
