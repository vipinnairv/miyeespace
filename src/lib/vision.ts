/** Image sizing for Claude vision, so returned pixel boxes can be mapped back to the plan. */

/** Limits for Claude 4.7 and later models (high-resolution tier). */
export const VISION_MAX_EDGE = 2576;
export const VISION_MAX_TOKENS = 4784;

/** Python-style round(): exact halves go to the even neighbour, as the API does. */
function roundHalfEven(n: number): number {
  const f = Math.floor(n);
  const d = n - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

/** The size Claude resizes an image to (before padding). */
export function resizedSize(width: number, height: number, maxEdge = VISION_MAX_EDGE, maxTokens = VISION_MAX_TOKENS): { w: number; h: number } {
  const fits = (w: number, h: number) =>
    Math.ceil(w / 28) * 28 <= maxEdge && Math.ceil(h / 28) * 28 <= maxEdge && Math.ceil(w / 28) * Math.ceil(h / 28) <= maxTokens;
  if (fits(width, height)) return { w: width, h: height };
  if (height > width) {
    const r = resizedSize(height, width, maxEdge, maxTokens);
    return { w: r.h, h: r.w };
  }
  const aspect = width / height;
  let lo = 1;
  let hi = width;
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid, Math.max(roundHalfEven(mid / aspect), 1))) lo = mid;
    else hi = mid;
  }
  return { w: lo, h: Math.max(roundHalfEven(lo / aspect), 1) };
}

export type DetectedItem = { label: string; kind: "DESK" | "CABIN" | "ROOM" | "OTHER"; x1: number; y1: number; x2: number; y2: number };

/**
 * Pixel boxes on the resized image → percent boxes on the plan. Unlabelled
 * items get names like WS_07 / CAB_02, continuing after names already in use.
 */
export function detectedToFound(items: DetectedItem[], size: { w: number; h: number }, usedNames: string[]) {
  const PREFIX = { DESK: "WS_", CABIN: "CAB_", ROOM: "MR_", OTHER: "SP_" } as const;
  const next: Record<string, number> = {};
  const used = new Set(usedNames.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, "")));
  for (const n of [...usedNames, ...items.map((i) => i.label)]) {
    const m = n.trim().match(/^([A-Za-z]+)[ _\-.]?(\d+)$/);
    if (m?.[1] && m[2]) {
      const p = `${m[1].toUpperCase()}_`;
      next[p] = Math.max(next[p] ?? 0, Number(m[2]));
    }
  }
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const out: { text: string; kind: DetectedItem["kind"]; box: { x: number; y: number; w: number; h: number } }[] = [];
  for (const it of items) {
    const x1 = clamp(Math.min(it.x1, it.x2), 0, size.w), x2 = clamp(Math.max(it.x1, it.x2), 0, size.w);
    const y1 = clamp(Math.min(it.y1, it.y2), 0, size.h), y2 = clamp(Math.max(it.y1, it.y2), 0, size.h);
    if (x2 - x1 < 2 || y2 - y1 < 2) continue;
    let text = it.label.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!text) {
      const p = PREFIX[it.kind];
      do {
        next[p] = (next[p] ?? 0) + 1;
        text = `${p}${String(next[p]).padStart(2, "0")}`;
      } while (used.has(text.toLowerCase().replace(/[^a-z0-9]/g, "")));
    }
    used.add(text.toLowerCase().replace(/[^a-z0-9]/g, ""));
    const w = Math.max(0.4, ((x2 - x1) / size.w) * 100), h = Math.max(0.4, ((y2 - y1) / size.h) * 100);
    out.push({ text, kind: it.kind, box: { x: clamp((x1 / size.w) * 100, 0, 100 - w), y: clamp((y1 / size.h) * 100, 0, 100 - h), w, h } });
  }
  return out;
}
