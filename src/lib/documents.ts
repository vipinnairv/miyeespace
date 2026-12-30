import { addDays } from "@/lib/utils";

export type DocItem = {
  typeId: string;
  name: string;
  category: string;
  required: boolean;
  renewable: boolean;
  doc: {
    applicable: boolean;
    expectedDate: string | null;
    validUntil: string | null;
    verifiedAt: string | null;
    note: string | null;
  } | null;
  files: { id: string; name: string; size: number; createdAt: string; mine: boolean }[];
};

export type DocStatus = "VERIFIED" | "UPLOADED" | "EXPIRING" | "EXPIRED" | "OVERDUE" | "MISSING" | "OPTIONAL" | "NOT_APPLICABLE";

export const DOC_STATUS_LABEL: Record<DocStatus, string> = {
  VERIFIED: "Verified",
  UPLOADED: "Uploaded · to verify",
  EXPIRING: "Renew soon",
  EXPIRED: "Expired",
  OVERDUE: "Overdue",
  MISSING: "Pending",
  OPTIONAL: "Optional",
  NOT_APPLICABLE: "Not needed",
};

/** Where a startup stands on one document. Renewals flag 30 days ahead. */
export function docStatus(item: DocItem, today: string): DocStatus {
  const applicable = item.doc ? item.doc.applicable : item.required;
  if (!applicable) return item.doc ? "NOT_APPLICABLE" : "OPTIONAL";
  const validUntil = item.doc?.validUntil;
  if (item.files.length) {
    if (item.renewable && validUntil && validUntil < today) return "EXPIRED";
    if (item.renewable && validUntil && validUntil <= addDays(today, 30)) return "EXPIRING";
    return item.doc?.verifiedAt ? "VERIFIED" : "UPLOADED";
  }
  if (item.doc?.expectedDate && item.doc.expectedDate < today) return "OVERDUE";
  return "MISSING";
}

/** Statuses that need someone to act. */
export const NEEDS_ACTION: DocStatus[] = ["UPLOADED", "EXPIRING", "EXPIRED", "OVERDUE", "MISSING"];

export const DOC_CATEGORY_LABEL: Record<string, string> = { KYC: "KYC", LEGAL: "Legal", INCUBATION: "Incubation", OTHER: "Other" };
