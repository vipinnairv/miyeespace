/** Shared labels and colours for floors, seats and the Floor Map. */

export type SeatKind = "DESK" | "CABIN" | "ROOM" | "OTHER";

export const SEAT_KIND_LABEL: Record<SeatKind, string> = {
  DESK: "Desk / workstation",
  CABIN: "Cabin",
  ROOM: "Meeting / board room",
  OTHER: "Other",
};

export const SEAT_KIND_SHORT: Record<SeatKind, string> = {
  DESK: "Desk",
  CABIN: "Cabin",
  ROOM: "Room",
  OTHER: "Other",
};

/**
 * Startup colours on the map: distinct, readable with white text, and in the
 * theme's family (blue, violet, teal, rose, amber-dark, green, indigo …).
 * Vacant seats are white with a green edge, so green is kept dark here.
 */
export const STARTUP_COLORS = [
  "#2563eb", // blue
  "#7c3aed", // violet
  "#0d9488", // teal
  "#e11d48", // rose
  "#b45309", // amber (dark, for contrast)
  "#4f46e5", // indigo
  "#c026d3", // fuchsia
  "#0369a1", // sky (dark)
  "#15803d", // green
  "#9333ea", // purple
  "#be123c", // crimson
  "#0f766e", // deep teal
  "#1d4ed8", // royal blue
  "#a16207", // ochre
  "#6d28d9", // deep violet
  "#334155", // slate
];

/** A stable colour per startup: by the startup's position in a sorted list. */
export function colorFor(index: number) {
  return STARTUP_COLORS[index % STARTUP_COLORS.length];
}

/** "[2026-01-01,2026-07-01)" → { from: "2026-01-01", to: "2026-06-30" | null } (inclusive). */
export function parseDateRange(range: string): { from: string; to: string | null } {
  const m = range.match(/^[[(]([^,]*),([^\])]*)[\])]$/);
  if (!m) return { from: "0000-01-01", to: null };
  const from = m[1] || "0000-01-01";
  let to: string | null = m[2] || null;
  if (to && range.endsWith(")")) {
    const d = new Date(`${to}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    to = d.toISOString().slice(0, 10);
  }
  return { from, to };
}

/** Do two inclusive date ranges overlap? (null end = open-ended) */
export function rangesOverlap(aFrom: string, aTo: string | null, bFrom: string, bTo: string | null) {
  return (aTo == null || aTo >= bFrom) && (bTo == null || bTo >= aFrom);
}

/** Natural sort for seat names: DBW_2 before DBW_10. */
export const byName = new Intl.Collator("en", { numeric: true, sensitivity: "base" }).compare;

/**
 * Font size for a seat's name inside its box on the plan, so the whole name fits at any zoom. Boxes are sized in % of
 * the plan, and the plan wrapper is a CSS container, so the size is in container units (cqw).
 */
export function seatLabelFont(name: string, w: number, h: number, aspect: number): string {
  const chars = Math.max(name.length, 2);
  // Width: about 0.62 em per character in bold UI text, with a little padding; height: one line at 80% of the box
  const byWidth = (w * 0.9) / (chars * 0.62);
  const byHeight = h * aspect * 0.8;
  return `clamp(5px, ${Math.min(byWidth, byHeight).toFixed(3)}cqw, 15px)`;
}
