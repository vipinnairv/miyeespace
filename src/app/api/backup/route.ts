import { requireOrgRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { buildWorkbook, xlsxResponse, type Cell, type Sheet } from "@/lib/xlsx";
import { todayIST } from "@/lib/utils";

/** Every table an organisation owns, in reading order, with the column that keeps its rows in a fixed order. */
const TABLES = [
  ["organizations", "id"], ["properties", "id"], ["buildings", "id"], ["floors", "id"], ["units", "id"], ["seats", "id"], ["seat_plans", "id"], ["spaces", "id"],
  ["startups", "id"], ["users", "id"], ["allotments", "id"], ["allotment_seats", "seat_id"], ["bookings", "id"], ["credit_ledger", "id"], ["credit_terms", "id"],
  ["invoices", "id"], ["consumptions", "id"], ["payments", "id"], ["deposit_entries", "id"], ["document_types", "id"], ["startup_documents", "id"],
  ["document_files", "id"], ["join_requests", "id"], ["activity_log", "id"],
] as const;
const PAGE = 1000; // the most rows Supabase returns at once
/** Added after the first release; a site that hasn't run the upgrade simply has no such sheet. */
const OPTIONAL = new Set<string>(["activity_log"]);

const cell = (v: unknown): Cell => {
  if (v === null || v === undefined || typeof v === "number") return v;
  // Excel holds at most 32,767 characters in a cell.
  return (typeof v === "object" ? JSON.stringify(v) : String(v)).slice(0, 32_767);
};

/**
 * Download backup: all of the organisation's records as one Excel workbook, a
 * sheet per table. Row Level Security limits every sheet to the admin's own
 * organisation. Uploaded files (KYC, photos, plans) are not included.
 */
export async function GET() {
  const profile = await requireOrgRole("ADMIN");
  const supabase = await createClient();
  const load = async ([table, order]: (typeof TABLES)[number]): Promise<Sheet | null> => {
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase.from(table).select("*").order(order as "id").range(from, from + PAGE - 1);
      if (error) {
        if (OPTIONAL.has(table)) return null;
        throw new Error(`Backup stopped at ${table}: ${error.message}`); // never hand over a partial backup as complete
      }
      rows.push(...((data ?? []) as unknown as Record<string, unknown>[]));
      if ((data?.length ?? 0) < PAGE) break;
    }
    const header = Object.keys(rows[0] ?? { "No records": "" });
    return { name: table, header, rows: rows.map((r) => header.map((h) => cell(r[h]))) };
  };
  const sheets: Sheet[] = [];
  // A few at a time: Cloudflare allows six open connections per request.
  for (let i = 0; i < TABLES.length; i += 5) {
    sheets.push(...(await Promise.all(TABLES.slice(i, i + 5).map(load))).filter((s): s is Sheet => s !== null));
  }
  const today = todayIST();
  const about: Sheet = {
    name: "About",
    header: ["Backup of", profile.organization.name],
    rows: [["Made on", today], ["Made by", profile.full_name], ["Not included", "Uploaded files: KYC documents, room photos, floor plans"], [], ["Sheet", "Records"], ...sheets.map((s) => [s.name, s.rows.length])],
  };
  return xlsxResponse(buildWorkbook([about, ...sheets]), `miyeespace-backup-${profile.organization.slug}-${today}.xlsx`);
}
