"use server";

import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth/session";
import { grantAccess } from "@/lib/accounts";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { parseCsv } from "@/lib/csv";
import { addDays, todayIST } from "@/lib/utils";
import type { Enums } from "@/types/database.types";

export type ImportState =
  | { ok: null }
  | { ok: boolean; message: string; errors?: string[]; created?: string[] };

const MAX_ROWS = 300;
const TIERS: Record<string, Enums<"incubation_tier">> = {
  "": "DRAWING_BOARD",
  "drawing board": "DRAWING_BOARD",
  drawing_board: "DRAWING_BOARD",
  drawingboard: "DRAWING_BOARD",
  launchpad: "LAUNCHPAD",
  "launch pad": "LAUNCHPAD",
  liftoff: "LIFTOFF",
  "lift off": "LIFTOFF",
};

/** Accepts 2026-04-01, 01-04-2026 and 01/04/2026 (day first, as Excel writes Indian dates). */
function parseDate(raw: string): string | null | "invalid" {
  const v = raw.trim();
  if (!v) return null;
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else if ((m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else return "invalid";
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return "invalid";
  return date.toISOString().slice(0, 10);
}

type Row = {
  line: number;
  startup: string;
  tier: Enums<"incubation_tier">;
  founderName: string;
  founderEmail: string;
  contractStart: string;
  contractEnd: string;
  credits: number | null;
  billing: {
    tenant_code: string | null;
    legal_name: string | null;
    billing_address: string | null;
    gstin: string | null;
    state: string | null;
    billing_email: string | null;
  };
};

/**
 * Bulk-create startups and their founders from a CSV.
 * Every row is checked first; if any row has a problem nothing is imported.
 */
export async function importStartups(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return { ok: false, message: "Admins only." };
  const orgId = caller.org_id;

  const file = formData.get("csv");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a CSV file." };
  if (file.size > 512 * 1024) return { ok: false, message: "The file is too large (max 500 KB)." };

  const table = parseCsv(await file.text());
  if (table.length < 2) return { ok: false, message: "The file has no rows under the header." };
  const header = table[0]!.map((h) => h.trim().toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, ""));
  const col = (name: string) => header.indexOf(name);
  const required = ["startup_name", "founder_name", "founder_email"];
  const missing = required.filter((h) => col(h) === -1);
  if (missing.length) return { ok: false, message: `Missing column(s): ${missing.join(", ")}. Use the template.` };
  if (table.length - 1 > MAX_ROWS) return { ok: false, message: `Up to ${MAX_ROWS} startups per file.` };

  const today = todayIST();
  const nextYear = new Date(`${today}T00:00:00Z`);
  nextYear.setUTCFullYear(nextYear.getUTCFullYear() + 1);
  const defaultEnd = addDays(nextYear.toISOString().slice(0, 10), -1); // one-year contract
  const cell = (r: string[], name: string) => (col(name) === -1 ? "" : (r[col(name)] ?? "").trim());

  const errors: string[] = [];
  const rows: Row[] = [];
  const seenEmails = new Set<string>();
  const seenNames = new Set<string>();
  const seenCodes = new Set<string>();
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    const startup = cell(r, "startup_name");
    const founderName = cell(r, "founder_name");
    const founderEmail = cell(r, "founder_email").toLowerCase();
    const tierRaw = cell(r, "tier").toLowerCase();
    const start = parseDate(cell(r, "contract_start"));
    const end = parseDate(cell(r, "contract_end"));
    const creditsRaw = cell(r, "monthly_credits");
    const problems: string[] = [];
    if (startup.length < 2) problems.push("startup name missing");
    if (founderName.length < 2) problems.push("founder name missing");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(founderEmail)) problems.push("founder email is not valid");
    if (!(tierRaw in TIERS)) problems.push(`tier "${cell(r, "tier")}" should be Drawing Board, Launchpad or Liftoff`);
    if (start === "invalid" || end === "invalid") problems.push("dates should look like 2026-04-01 or 01-04-2026");
    const credits = creditsRaw === "" ? null : Number(creditsRaw);
    if (credits !== null && (!Number.isFinite(credits) || credits < 0)) problems.push("monthly credits must be a number");
    if (seenEmails.has(founderEmail)) problems.push("founder email repeats an earlier row");
    if (seenNames.has(startup.toLowerCase())) problems.push("startup name repeats an earlier row");
    seenEmails.add(founderEmail);
    seenNames.add(startup.toLowerCase());
    const contractStart = start && start !== "invalid" ? start : today;
    const contractEnd = end && end !== "invalid" ? end : defaultEnd;
    if (contractEnd < contractStart) problems.push("contract end is before its start");
    const opt = (name: string) => cell(r, name) || null;
    const gstin = opt("gstin")?.toUpperCase() ?? null;
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) problems.push("GSTIN should be 15 letters and digits");
    const billingEmail = opt("billing_email")?.toLowerCase() ?? null;
    if (billingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) problems.push("billing email is not valid");
    const tenantCode = opt("tenant_code");
    if (tenantCode && seenCodes.has(tenantCode.toLowerCase())) problems.push("tenant code repeats an earlier row");
    if (tenantCode) seenCodes.add(tenantCode.toLowerCase());
    const billing = {
      tenant_code: tenantCode,
      legal_name: opt("legal_name"),
      billing_address: opt("billing_address"),
      gstin,
      state: opt("state"),
      billing_email: billingEmail,
    };
    if (problems.length) errors.push(`Row ${line} (${startup || "no name"}): ${problems.join("; ")}.`);
    else rows.push({ line, startup, tier: TIERS[tierRaw]!, founderName, founderEmail, contractStart, contractEnd, credits, billing });
  });
  if (errors.length) {
    return { ok: false, message: `Nothing was imported. Fix ${errors.length} row(s) and upload again.`, errors };
  }

  const supabase = await createClient();
  const created: string[] = [];
  for (const row of rows) {
    const { data: startup, error } = await supabase
      .from("startups")
      .insert({
        org_id: orgId,
        name: row.startup,
        tier: row.tier,
        // null: the database fills in the organisation's tier default
        monthly_credits: row.credits as unknown as number,
        contract_start: row.contractStart,
        contract_end: row.contractEnd,
        ...row.billing,
      })
      .select("id")
      .single();
    if (error || !startup) {
      errors.push(`Row ${row.line} (${row.startup}): ${friendlyError(error)}`);
      continue;
    }
    const access = await grantAccess({
      fullName: row.founderName,
      email: row.founderEmail,
      role: "FOUNDER",
      orgId,
      startupId: startup.id,
    });
    if (!access.ok) {
      await supabase.from("startups").delete().eq("id", startup.id);
      errors.push(`Row ${row.line} (${row.startup}): ${access.message}`);
      continue;
    }
    created.push(row.startup);
  }

  revalidatePath("/", "layout");
  return {
    ok: errors.length === 0,
    message: errors.length
      ? `Imported ${created.length} of ${rows.length}. ${errors.length} row(s) were skipped.`
      : `Imported ${created.length} startups and their founders.`,
    errors,
    created,
  };
}
