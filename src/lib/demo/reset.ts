import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildDemoPayload } from "./build";
import { DEMO } from "./config";
import type { Json } from "@/types/database.types";

// One small PDF that every demo KYC file opens.
const SAMPLE_PDF =
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 360 160]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 74>>stream\nBT /F1 14 Tf 24 90 Td (Sample document - Demo Incubator) Tj 0 -24 Td (Not a real file.) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";

/**
 * Makes sure the demo exists and is less than a day old; rebuilds it otherwise.
 * Four requests at most: check, rebuild, sample file.
 */
export async function ensureDemo(origin: string) {
  const admin = createAdminClient();
  const { data: org } = await admin.from("organizations").select("created_at").eq("slug", DEMO.slug).maybeSingle();
  const maxAgeMs = DEMO.maxAgeHours * 3600_000;
  if (org && Date.now() - Date.parse(org.created_at) < maxAgeMs) return;

  const { data: rebuilt, error } = await admin.rpc("demo_reset", {
    p_slug: DEMO.slug,
    p_payload: buildDemoPayload(origin) as unknown as Json,
    p_max_age: `${DEMO.maxAgeHours} hours`,
  });
  if (error) throw new Error(`Demo rebuild failed: ${error.message}`);
  if (rebuilt) {
    await admin.storage
      .from("tenant-documents")
      .upload(DEMO.sampleDocument, new Blob([SAMPLE_PDF], { type: "application/pdf" }), { upsert: true, contentType: "application/pdf" });
  }
}
