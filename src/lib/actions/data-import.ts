"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { parseCsv } from "@/lib/csv";
import { readXlsx } from "@/lib/xlsx-read";
import { CIN_RE, PAN_RE, TAN_RE } from "@/lib/form";
import { round2 } from "@/lib/billing";
import { addDays, todayIST } from "@/lib/utils";
import type { TablesInsert, TablesUpdate } from "@/types/database.types";

/** Result of an import: what changed, plus row-level notes. Nothing is saved on a check-only run. */
export type DataImportState =
  | { ok: null }
  | { ok: boolean; message: string; checkOnly?: boolean; counts?: Record<string, number>; warnings?: string[] };

const MAX_ROWS = 5000;
const MAX_WARNINGS = 200;
/** Lower-case letters and digits only, so "Tenant SID" matches "tenantsid". */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const num = (v: string) => {
  const n = Number(v.replace(/[₹,\s]/g, ""));
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
};
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Nov 2026", "November 2026", "2026-11", "11/2026" → 2026-11-01. */
function parseMonth(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  let m = v.match(/^([a-z]{3})[a-z]*[\s\-/]+(\d{4})$/);
  if (m && MONTHS.includes(m[1]!)) return `${m[2]}-${String(MONTHS.indexOf(m[1]!) + 1).padStart(2, "0")}-01`;
  m = v.match(/^(\d{4})-(\d{1,2})(-\d{1,2})?$/);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return `${m[1]}-${m[2]!.padStart(2, "0")}-01`;
  m = v.match(/^(\d{1,2})[/-](\d{4})$/);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return `${m[2]}-${m[1]!.padStart(2, "0")}-01`;
  return null;
}

/** "01-Nov-2026", "01-11-2026", "2026-11-01" or an Excel serial day → 2026-11-01. */
function parseDay(raw: string): string | null {
  const v = raw.trim();
  let m = v.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[A-Za-z]*[-/ ](\d{4})/);
  if (m && MONTHS.includes(m[2]!.toLowerCase()))
    return `${m[3]}-${String(MONTHS.indexOf(m[2]!.toLowerCase()) + 1).padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  if (/^\d{5}(\.\d+)?$/.test(v)) return addDays("1899-12-30", Math.floor(Number(v)));
  return null;
}

async function readTable(file: File): Promise<string[][] | string> {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".xlsx")) return await readXlsx(new Uint8Array(await file.arrayBuffer()));
    if (name.endsWith(".csv")) return parseCsv(await file.text());
  } catch {
    return `Couldn't read ${file.name}. Save it again as .xlsx or .csv and retry.`;
  }
  return `${file.name}: use an .xlsx or .csv file.`;
}

type Sheet = { rows: string[][]; get: (row: string[], ...names: string[]) => string; has: (...names: string[]) => boolean };

/** Reads the upload and finds the header row (the first row that has the key column). */
async function openSheet(formData: FormData, keyColumns: string[]): Promise<Sheet | string> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return "Choose the Excel file to import.";
  if (file.size > 5 * 1024 * 1024) return "The file must be under 5 MB.";
  const table = await readTable(file);
  if (typeof table === "string") return table;
  const headerAt = table.slice(0, 10).findIndex((r) => r.some((c) => keyColumns.includes(norm(c))));
  if (headerAt === -1) return `This doesn't look like the right file: no "${keyColumns[0]}" column found.`;
  const header = table[headerAt]!.map(norm);
  const rows = table.slice(headerAt + 1).filter((r) => r.some((c) => c.trim() !== ""));
  if (!rows.length) return "The file has no rows under the header.";
  if (rows.length > MAX_ROWS) return `Up to ${MAX_ROWS} rows per file.`;
  const idx = (names: string[]) => names.map((n) => header.indexOf(n)).find((i) => i !== -1) ?? -1;
  return {
    rows,
    get: (row, ...names) => {
      const i = idx(names);
      return i === -1 ? "" : (row[i] ?? "").trim();
    },
    has: (...names) => idx(names) !== -1,
  };
}

async function admin() {
  const caller = await getProfile();
  return caller?.role === "ADMIN" && caller.is_active && caller.org_id ? caller : null;
}

function finish(checkOnly: boolean, counts: Record<string, number>, warnings: string[], summary: string): DataImportState {
  const extra = warnings.length > MAX_WARNINGS ? [`…and ${warnings.length - MAX_WARNINGS} more.`] : [];
  if (!checkOnly) revalidatePath("/", "layout");
  return {
    ok: true,
    checkOnly,
    message: checkOnly ? `Check only, nothing saved. ${summary}` : summary,
    counts,
    warnings: [...warnings.slice(0, MAX_WARNINGS), ...extra],
  };
}

type StartupKey = { id: string; name: string; legal_name: string | null; alias: string | null; tenant_code: string | null; external_ref: string | null };

/** Finds a startup by system ID, tenant code, or name / legal name / alias. */
function startupMatcher(startups: StartupKey[]) {
  const byRef = new Map<string, StartupKey>();
  const byCode = new Map<string, StartupKey>();
  const byName = new Map<string, StartupKey>();
  for (const s of startups) {
    if (s.external_ref) byRef.set(norm(s.external_ref), s);
    if (s.tenant_code) byCode.set(norm(s.tenant_code), s);
    for (const n of [s.name, s.legal_name, s.alias]) if (n && !byName.has(norm(n))) byName.set(norm(n), s);
  }
  return (ids: string[], names: string[]) => {
    for (const id of ids.filter(Boolean)) {
      const hit = byRef.get(norm(id)) ?? byCode.get(norm(id));
      if (hit) return hit;
    }
    for (const n of names.filter(Boolean)) {
      const hit = byName.get(norm(n));
      if (hit) return hit;
    }
    return null;
  };
}

// ---------------------------------------------------------------------------
// Tenant (startup) master
// ---------------------------------------------------------------------------

/**
 * Company details from a tenant master export: legal name, alias, PAN, TAN,
 * CIN, contact number and the collection / accounting contacts. Matches by
 * the old system's ID, the company code, or the name. Safe to run again.
 */
export async function importTenantMaster(_prev: DataImportState, formData: FormData): Promise<DataImportState> {
  const caller = await admin();
  if (!caller) return { ok: false, message: "Admins only." };
  const checkOnly = formData.get("checkOnly") === "on";
  const createMissing = formData.get("createMissing") === "on";
  const sheet = await openSheet(formData, ["companyname", "tenantname", "startupname"]);
  if (typeof sheet === "string") return { ok: false, message: sheet };

  const supabase = await createClient();
  const { data: startups } = await supabase.from("startups").select("id, name, legal_name, alias, tenant_code, external_ref");
  const find = startupMatcher(startups ?? []);
  const counts = { updated: 0, created: 0, unchanged: 0, skipped: 0 };
  const warnings: string[] = [];
  const today = todayIST();
  const yearEnd = addDays(`${Number(today.slice(0, 4)) + 1}${today.slice(4)}`, -1);
  const seen = new Set<string>();

  for (const [i, r] of sheet.rows.entries()) {
    const line = `Row ${i + 2}`;
    const company = sheet.get(r, "companyname", "tenantname", "startupname");
    const alias = sheet.get(r, "alias", "shortname", "brandname");
    const ref = sheet.get(r, "systemgeneratedid", "systemid", "tenantsid");
    const code = sheet.get(r, "companycode", "tenantcode");
    const activeRaw = sheet.get(r, "active", "status");
    const active = !/^(no|n|false|0|inactive)$/i.test(activeRaw);
    if (company.length < 2) {
      counts.skipped++;
      warnings.push(`${line}: no company name, skipped.`);
      continue;
    }
    const key = norm(ref || code || company);
    if (seen.has(key)) {
      counts.skipped++;
      warnings.push(`${line} (${company}): repeats an earlier row, skipped.`);
      continue;
    }
    seen.add(key);

    const id = (v: string, re: RegExp, label: string) => {
      const u = v.toUpperCase().replace(/\s/g, "");
      if (!u || /^(na|n\/a|nil|-|0)$/i.test(u)) return undefined;
      if (!re.test(u)) {
        warnings.push(`${line} (${company}): ${label} "${v}" doesn't look right, left out.`);
        return undefined;
      }
      return u;
    };
    const phone = sheet.get(r, "contactno", "contactnumber", "phone", "mobile").replace(/[^\d+\-\s]/g, "").slice(0, 20);
    const fields = {
      legal_name: company.slice(0, 200),
      alias: alias ? alias.slice(0, 80) : undefined,
      pan: id(sheet.get(r, "pannumber", "pan"), PAN_RE, "PAN"),
      tan: id(sheet.get(r, "tannumber", "tan"), TAN_RE, "TAN"),
      cin: id(sheet.get(r, "cinnumber", "cin", "llpin"), CIN_RE, "CIN"),
      contact_phone: phone.length >= 6 ? phone : undefined,
      collection_poc: sheet.get(r, "collectionpoc").slice(0, 120) || undefined,
      accounting_poc: sheet.get(r, "accountingpoc").slice(0, 120) || undefined,
      external_ref: ref ? ref.slice(0, 60) : undefined,
    };
    const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as TablesUpdate<"startups">;

    const match = find([ref, code], [company, alias]);
    if (match) {
      const update: TablesUpdate<"startups"> = { ...clean };
      if (code && !match.tenant_code) update.tenant_code = code.slice(0, 30);
      // Never take another startup's system ID.
      if (update.external_ref && match.external_ref && norm(match.external_ref) !== norm(update.external_ref)) delete update.external_ref;
      if (!Object.keys(update).length) {
        counts.unchanged++;
        continue;
      }
      if (!active) warnings.push(`${line} (${company}): marked inactive in the file; details updated, status not changed.`);
      if (!checkOnly) {
        const { error } = await supabase.from("startups").update(update).eq("id", match.id);
        if (error) {
          counts.skipped++;
          warnings.push(`${line} (${company}): ${friendlyError(error)}`);
          continue;
        }
      }
      counts.updated++;
    } else if (createMissing && active) {
      if (!checkOnly) {
        const { error } = await supabase.from("startups").insert({
          org_id: caller.org_id!,
          name: (alias || company).slice(0, 120),
          tier: "DRAWING_BOARD",
          contract_start: today,
          contract_end: yearEnd,
          tenant_code: code ? code.slice(0, 30) : null,
          // null: the database fills in the organisation's tier default
          monthly_credits: null as unknown as number,
          ...clean,
        } as TablesInsert<"startups">);
        if (error) {
          counts.skipped++;
          warnings.push(`${line} (${company}): ${friendlyError(error)}`);
          continue;
        }
      }
      counts.created++;
      warnings.push(`${line} (${company}): new startup with a one-year lease from today; set its real lease and tier.`);
    } else {
      counts.skipped++;
      warnings.push(`${line} (${company}): no matching startup${active ? "" : " (inactive)"}, skipped.`);
    }
  }
  return finish(
    checkOnly,
    counts,
    warnings,
    `${counts.updated} updated, ${counts.created} created, ${counts.unchanged} already up to date, ${counts.skipped} skipped.`,
  );
}

// ---------------------------------------------------------------------------
// Meeting room settings
// ---------------------------------------------------------------------------

/**
 * Room settings: internal (startup) rate, external rate, who can book it and
 * its calendar colour. The internal rupee rate becomes credits per hour at the
 * property's credit value. Matches rooms by name.
 */
export async function importRoomSettings(_prev: DataImportState, formData: FormData): Promise<DataImportState> {
  const caller = await admin();
  if (!caller) return { ok: false, message: "Admins only." };
  const checkOnly = formData.get("checkOnly") === "on";
  const createPropertyId = String(formData.get("createPropertyId") ?? "");
  const createMissing = z.uuid().safeParse(createPropertyId).success;
  const sheet = await openSheet(formData, ["subunitname", "roomname", "spacename", "name"]);
  if (typeof sheet === "string") return { ok: false, message: sheet };

  const supabase = await createClient();
  const [{ data: spaces }, { data: properties }] = await Promise.all([
    supabase.from("spaces").select("id, name, category, property_id, is_bookable"),
    supabase.from("properties").select("id, credit_value"),
  ]);
  const creditValue = new Map((properties ?? []).map((p) => [p.id, Number(p.credit_value)]));
  if (createMissing && !creditValue.has(createPropertyId)) return { ok: false, message: "Choose a property for new rooms." };
  const byName = new Map((spaces ?? []).map((s) => [norm(s.name), s]));
  const counts = { updated: 0, created: 0, skipped: 0 };
  const warnings: string[] = [];

  for (const [i, r] of sheet.rows.entries()) {
    const name = sheet.get(r, "subunitname", "roomname", "spacename", "name");
    const line = `Row ${i + 2} (${name || "no name"})`;
    if (!name) {
      counts.skipped++;
      continue;
    }
    const description = sheet.get(r, "description");
    const internalRate = num(sheet.get(r, "internalrate", "startuprate", "rate"));
    const externalRate = num(sheet.get(r, "externalrate", "outsiderate"));
    const vis = (v: string) => (v ? !/private|no|hidden|internal only/i.test(v) : undefined);
    const internalVisible = vis(sheet.get(r, "internalvisibility"));
    const externalVisible = vis(sheet.get(r, "externalvisibility"));
    const colour = sheet.get(r, "colour", "color").replace("#", "");
    const color = /^[0-9a-fA-F]{6}$/.test(colour) ? `#${colour.toLowerCase()}` : undefined;
    if (colour && !color) warnings.push(`${line}: colour "${colour}" isn't a hex code, left out.`);

    const space = byName.get(norm(name));
    if (space && !space.is_bookable) {
      counts.skipped++;
      warnings.push(`${line}: this is a cabin or desk area, not a bookable room; skipped.`);
      continue;
    }
    const propertyId = space?.property_id ?? createPropertyId;
    const cv = creditValue.get(propertyId) ?? 500;
    const update: TablesUpdate<"spaces"> = {};
    if (internalRate !== null) {
      const credits = round2(internalRate / cv);
      if (credits > 1000) warnings.push(`${line}: internal rate ₹${internalRate} is more than 1000 credits an hour; left out.`);
      else update.hourly_credit_cost = credits;
    }
    if (externalRate !== null) update.external_hourly_rate = externalRate > 0 ? externalRate : null;
    if (internalVisible !== undefined) update.startups_can_book = internalVisible;
    if (externalVisible !== undefined) update.outsiders_allowed = externalVisible;
    if (color) update.color = color;
    if (description) update.description = description.slice(0, 300);

    if (space) {
      if (!checkOnly) {
        const { error } = await supabase.from("spaces").update(update).eq("id", space.id);
        if (error) {
          counts.skipped++;
          warnings.push(`${line}: ${friendlyError(error)}`);
          continue;
        }
      }
      counts.updated++;
    } else if (createMissing) {
      const d = `${name} ${description}`.toLowerCase();
      const category: TablesInsert<"spaces">["category"] = /board/.test(d) ? "BOARDROOM" : /conference|hall|auditorium/.test(d) ? "CONFERENCE_HALL" : /booth|phone/.test(d) ? "TELEPHONE_BOOTH" : "MEETING_ROOM";
      const seats = Number(d.match(/(\d+)\s*(seat|seater|pax|people|persons)/)?.[1] ?? (category === "TELEPHONE_BOOTH" ? 1 : 6));
      if (!checkOnly) {
        const { data, error } = await supabase
          .from("spaces")
          .insert({
            org_id: caller.org_id!,
            property_id: createPropertyId,
            name: name.slice(0, 120),
            category,
            capacity: Math.min(Math.max(seats, 1), 1000),
            requires_approval: category === "BOARDROOM" || category === "CONFERENCE_HALL",
            hourly_credit_cost: 1,
            ...update,
          })
          .select("id, name, category, property_id, is_bookable")
          .single();
        if (error || !data) {
          counts.skipped++;
          warnings.push(`${line}: ${friendlyError(error)}`);
          continue;
        }
        byName.set(norm(name), data);
      }
      counts.created++;
    } else {
      counts.skipped++;
      warnings.push(`${line}: no room with this name; add it first, or choose a property for new rooms.`);
    }
  }
  return finish(checkOnly, counts, warnings, `${counts.updated} rooms updated, ${counts.created} added, ${counts.skipped} skipped.`);
}

// ---------------------------------------------------------------------------
// Consumption
// ---------------------------------------------------------------------------

/**
 * One-time charges from a consumption export (startup and user wise). Each row
 * keeps its system ID, so importing the same file again updates instead of
 * doubling. Rows already invoiced in the old system are skipped unless asked.
 */
export async function importConsumption(_prev: DataImportState, formData: FormData): Promise<DataImportState> {
  const caller = await admin();
  if (!caller) return { ok: false, message: "Admins only." };
  const checkOnly = formData.get("checkOnly") === "on";
  const includeInvoiced = formData.get("includeInvoiced") === "on";
  const sheet = await openSheet(formData, ["totalamount", "amount", "revenuehead"]);
  if (typeof sheet === "string") return { ok: false, message: sheet };
  if (!sheet.has("month", "startdate", "date")) return { ok: false, message: 'The file needs a "Month" or "Start Date" column.' };

  const supabase = await createClient();
  const [{ data: startups }, { data: existing }] = await Promise.all([
    supabase.from("startups").select("id, name, legal_name, alias, tenant_code, external_ref"),
    supabase.from("consumptions").select("id, external_ref, invoice:invoices(status)").not("external_ref", "is", null),
  ]);
  const find = startupMatcher(startups ?? []);
  const byRef = new Map((existing ?? []).map((c) => [c.external_ref!, c]));
  const counts = { added: 0, updated: 0, alreadyInvoiced: 0, skipped: 0 };
  const warnings: string[] = [];
  const inserts: Record<string, unknown>[] = [];
  const seen = new Set<string>();

  for (const [i, r] of sheet.rows.entries()) {
    const line = `Row ${i + 2}`;
    const ref = sheet.get(r, "systemid", "id", "reference").slice(0, 60);
    const company = sheet.get(r, "companyname");
    const tenant = sheet.get(r, "tenantname", "startupname", "startup");
    const who = tenant || company || "no name";
    const startup = find([sheet.get(r, "tenantsid", "tenantcode", "tenantid")], [tenant, company]);
    if (!startup) {
      counts.skipped++;
      warnings.push(`${line} (${who}): no matching startup, skipped.`);
      continue;
    }
    const month = parseMonth(sheet.get(r, "month")) ?? parseDay(sheet.get(r, "startdate", "date"))?.slice(0, 8).concat("01") ?? null;
    if (!month) {
      counts.skipped++;
      warnings.push(`${line} (${who}): couldn't read the month, skipped.`);
      continue;
    }
    const invoiceNo = sheet.get(r, "invoicenumbergenerated", "invoicenumber", "invoiceno");
    if (invoiceNo && !/^draft$/i.test(invoiceNo) && !includeInvoiced) {
      counts.alreadyInvoiced++;
      continue;
    }
    const quantity = num(sheet.get(r, "quantity", "qty", "hours")) ?? 1;
    const price = num(sheet.get(r, "price", "rate", "unitprice")) ?? 0;
    const total = num(sheet.get(r, "totalamount", "amount")) ?? round2(quantity * price);
    if (quantity < 0 || price < 0 || total < 0) {
      counts.skipped++;
      warnings.push(`${line} (${who}): negative amounts aren't charges; raise a credit note instead. Skipped.`);
      continue;
    }
    const revenueHead = (sheet.get(r, "revenuehead", "head", "category") || "Other charges").slice(0, 80);
    const description = (sheet.get(r, "description", "particulars") || revenueHead).slice(0, 300);
    if (ref && seen.has(ref)) {
      counts.skipped++;
      warnings.push(`${line} (${who}): system ID ${ref} repeats an earlier row, skipped.`);
      continue;
    }
    if (ref) seen.add(ref);
    const row = {
      startup_id: startup.id,
      month,
      revenue_head: revenueHead.length >= 2 ? revenueHead : "Other charges",
      description,
      quantity,
      unit_price: price,
      amount: round2(total),
      source: "IMPORT",
      external_ref: ref || null,
      chargeable: true,
    };
    const prior = ref ? byRef.get(ref) : undefined;
    if (prior) {
      if (prior.invoice?.status === "ISSUED") {
        counts.skipped++;
        warnings.push(`${line} (${who}): already on an issued invoice here, left as it is.`);
        continue;
      }
      if (!checkOnly) {
        const { error } = await supabase.from("consumptions").update(row).eq("id", prior.id);
        if (error) {
          counts.skipped++;
          warnings.push(`${line} (${who}): ${friendlyError(error)}`);
          continue;
        }
      }
      counts.updated++;
    } else {
      inserts.push({ ...row, org_id: caller.org_id!, created_by: caller.id });
      counts.added++;
    }
  }

  if (!checkOnly) {
    for (let i = 0; i < inserts.length; i += 500) {
      const chunk = inserts.slice(i, i + 500);
      const { error } = await supabase.from("consumptions").insert(chunk as never);
      if (error) {
        counts.added -= inserts.length - i;
        warnings.unshift(`Couldn't save ${inserts.length - i} new row(s): ${friendlyError(error)}`);
        break;
      }
    }
  }
  return finish(
    checkOnly,
    counts,
    warnings,
    `${counts.added} charges added, ${counts.updated} updated, ${counts.alreadyInvoiced} already invoiced in the old system, ${counts.skipped} skipped.`,
  );
}
