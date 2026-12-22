/** Free-credit rules for a property, shared by forms and pages. */

export type CreditBand = { upto: number | null; credits: number };

export const CREDIT_RULE_LABEL = {
  PER_SEAT: "Hours per seat",
  SEAT_BANDS: "Plans by team size",
} as const;
export type CreditRule = keyof typeof CREDIT_RULE_LABEL;

export function readBands(value: unknown): CreditBand[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((b) => {
    const upto = b?.upto === null || b?.upto === undefined ? null : Number(b.upto);
    const credits = Number(b?.credits);
    return Number.isFinite(credits) && (upto === null || Number.isFinite(upto)) ? [{ upto, credits }] : [];
  });
}

/** [{upto:2,credits:4},{upto:null,credits:15}] → "2=4, more=15" */
export function formatBands(bands: CreditBand[]): string {
  return bands.map((b) => `${b.upto === null ? "more" : b.upto}=${b.credits}`).join(", ");
}

/** "2=4, 4=5, more=15" → bands, or an error message. */
export function parseBands(text: string): CreditBand[] | string {
  const parts = text.split(/[,\n;]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return "Enter at least one band, e.g. 2=4, 4=5, more=15.";
  const bands: CreditBand[] = [];
  for (const part of parts) {
    const m = part.match(/^(\d+|more|\+)\s*[=:]\s*(\d+(?:\.\d+)?)$/i);
    if (!m) return `"${part}" should look like 4=5 (up to 4 seats get 5 credits) or more=15.`;
    const upto = /^\d+$/.test(m[1]!) ? Number(m[1]) : null;
    bands.push({ upto, credits: Number(m[2]) });
  }
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i]!;
    if (b.upto === null && i !== bands.length - 1) return `"more" must be the last band.`;
    if (i > 0 && b.upto !== null && bands[i - 1]!.upto !== null && b.upto <= bands[i - 1]!.upto!) {
      return "Bands must go up in seat numbers, e.g. 2=4, 4=5, 6=6.";
    }
  }
  return bands;
}

/** Plain-English summary of a property's rule. */
export function describeRule(p: { credit_rule: string; credits_per_seat: number; credit_bands: unknown }): string {
  if (p.credit_rule === "PER_SEAT") return `${Number(p.credits_per_seat)} free hours per seat each month`;
  const bands = readBands(p.credit_bands);
  let from = 1;
  return bands
    .map((b) => {
      const label = b.upto === null ? `${from}+ seats` : from === b.upto ? `${b.upto} seat${b.upto === 1 ? "" : "s"}` : `${from}–${b.upto} seats`;
      if (b.upto !== null) from = b.upto + 1;
      return `${label}: ${b.credits}`;
    })
    .join(" · ");
}
