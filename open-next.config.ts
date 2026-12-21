import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Defaults only: the app renders per request and uses no incremental (ISR) cache.
export default defineCloudflareConfig({});
