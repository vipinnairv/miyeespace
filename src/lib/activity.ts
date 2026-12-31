/** Turning activity_log rows into sentences people can read. */
import { ddmmyyyy } from "@/lib/utils";

export const ENTITY_LABEL: Record<string, string> = {
  invoices: "Invoice",
  payments: "Payment",
  deposit_entries: "Deposit",
  allotments: "Seat allotment",
  credit_terms: "Credit or discount",
  consumptions: "Charge",
  startups: "Startup",
  users: "Person",
  seat_plans: "Seat plan",
  properties: "Property",
  bookings: "Booking",
  organizations: "Settings",
};
export const ACTION_LABEL: Record<string, string> = { ADDED: "Added", CHANGED: "Changed", REMOVED: "Removed" };

const FIELD: Record<string, string> = {
  tds_amount: "TDS", is_active: "Active", full_name: "Name", gst_rate: "GST rate", gstin: "GSTIN", pan: "PAN", tan: "TAN", cin: "CIN", during: "Time", tier: "Stage",
  inr_per_credit: "₹ per credit", credit_value: "₹ per credit", starts_at: "Starts", ends_at: "Ends", lease_approved_at: "Lease approval", net_amount: "Net", cgst: "CGST", sgst: "SGST", igst: "IGST",
};
export const fieldLabel = (k: string) => FIELD[k] ?? (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, " ");

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "blank";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "object") return "updated";
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}(T|$)/.test(s)) return ddmmyyyy(s);
  const word = /^[A-Z]+(_[A-Z]+)*$/.test(s) && s.length > 3 ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ") : s;
  return word.length > 60 ? `${word.slice(0, 57)}…` : word;
}

/** {"amount": [100, 200]} → ["Amount: 100 → 200"]; private details say only that they changed. */
export function describeChanges(changes: unknown): string[] {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return [];
  return Object.entries(changes).map(([k, pair]) => {
    const [a, b] = Array.isArray(pair) ? pair : [null, null];
    if ((a === null && b === null) || (typeof a === "object" && a) || (typeof b === "object" && b)) return `${fieldLabel(k)} changed`;
    return `${fieldLabel(k)}: ${show(a)} → ${show(b)}`;
  });
}
