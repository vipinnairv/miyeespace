import type { Enums } from "@/types/database.types";

export const ROLE_LABEL: Record<Enums<"user_role">, string> = {
  SUPER_ADMIN: "Commander",
  ADMIN: "Admin",
  STAFF: "Staff",
  FOUNDER: "Founder",
  MEMBER: "Member",
};

export const ORG_TYPES = ["INCUBATOR", "ACCELERATOR", "COWORKING", "UNIVERSITY", "CORPORATE", "OTHER"] as const;
export type OrgType = (typeof ORG_TYPES)[number];
export const ORG_TYPE_LABEL: Record<OrgType, string> = {
  INCUBATOR: "Incubator",
  ACCELERATOR: "Accelerator",
  COWORKING: "Co-working space",
  UNIVERSITY: "University / campus",
  CORPORATE: "Corporate innovation centre",
  OTHER: "Other",
};

export const TIER_LABEL: Record<Enums<"incubation_tier">, string> = {
  DRAWING_BOARD: "Drawing Board",
  LAUNCHPAD: "Launchpad",
  LIFTOFF: "Liftoff",
};

export const CATEGORY_LABEL: Record<Enums<"space_category">, string> = {
  DEDICATED_WORKSTATION: "Dedicated Workstation",
  OPEN_CUBICLE: "Open Cubicle",
  ENCLOSED_CABIN: "Enclosed Cabin",
  MEETING_ROOM: "Meeting Room",
  TELEPHONE_BOOTH: "Telephone Booth",
  BOARDROOM: "Boardroom",
  CONFERENCE_HALL: "Conference Hall",
  COURTYARD: "Courtyard",
};

export const STATUS_LABEL: Record<Enums<"booking_status">, string> = {
  AUTO_APPROVED: "Confirmed",
  PENDING_APPROVAL: "Awaiting approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const LIVE_STATUSES: Enums<"booking_status">[] = ["AUTO_APPROVED", "PENDING_APPROVAL", "APPROVED"];

export type AvRequirements = { av: boolean; mic: boolean; projector: boolean };

export function readAv(value: unknown): AvRequirements {
  const v = (value ?? {}) as Partial<Record<keyof AvRequirements, unknown>>;
  return { av: v.av === true, mic: v.mic === true, projector: v.projector === true };
}

/** Bookable hours shown in the availability grid (IST). */
export const DAY_START_HOUR = 8;
export const DAY_END_HOUR = 21;
export const SLOT_MINUTES = 30;

export const LONG_TERM_CATEGORIES: Enums<"space_category">[] = ["DEDICATED_WORKSTATION", "OPEN_CUBICLE", "ENCLOSED_CABIN"];
export const APPROVAL_CATEGORIES: Enums<"space_category">[] = ["BOARDROOM", "CONFERENCE_HALL", "COURTYARD"];

/** Seat limits, mirroring the spaces_capacity_by_category check constraint. */
export const CAPACITY_RULE: Partial<Record<Enums<"space_category">, { min: number; max: number }>> = {
  DEDICATED_WORKSTATION: { min: 1, max: 4 },
  OPEN_CUBICLE: { min: 1, max: 6 },
  ENCLOSED_CABIN: { min: 6, max: 12 },
};
