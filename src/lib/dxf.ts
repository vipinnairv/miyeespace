/**
 * Minimal DXF (ASCII) reader for floor plans: turns a CAD drawing into flat
 * line work plus text labels in world coordinates, so it can be drawn as the
 * floor plan image and its seat labels (WS_01, CAB_03 …) placed automatically.
 *
 * Handles LINE, LWPOLYLINE, POLYLINE, CIRCLE, ARC, ELLIPSE, SPLINE, SOLID,
 * TEXT, MTEXT, INSERT (nested blocks, with ATTRIBs) and DIMENSION blocks.
 * Runs in the browser; nothing is uploaded until the plan is saved.
 */

export type Pt = { x: number; y: number };
export type Path = { layer: string; pts: Pt[]; closed: boolean };
export type Label = { layer: string; text: string; x: number; y: number; height: number; rotation: number; cx: number; cy: number };
export type Drawing = {
  paths: Path[];
  labels: Label[];
  layers: { name: string; count: number }[];
};

type Pair = [number, string];
type Ent = { type: string; pairs: Pair[]; attribs?: Ent[]; vertices?: Ent[] };
type M = [number, number, number, number, number, number]; // a b c d e f: x' = a x + c y + e, y' = b x + d y + f

const I: M = [1, 0, 0, 1, 0, 0];
const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: M, p: Pt): Pt => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] });
const rad = (deg: number) => (deg * Math.PI) / 180;

export class DxfError extends Error {}

function pairsOf(text: string): Pair[] {
  if (text.startsWith("AutoCAD Binary DXF")) throw new DxfError("This is a binary DXF. Save it again as an ASCII DXF (AutoCAD: Save As → DXF, format ASCII).");
  const lines = text.split(/\r?\n/);
  const out: Pair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number(lines[i]!.trim());
    if (!Number.isFinite(code)) throw new DxfError("This file doesn't look like a DXF drawing.");
    out.push([code, lines[i + 1]!]);
  }
  return out;
}

const num = (e: Ent, code: number, dflt = 0) => {
  const p = e.pairs.find((x) => x[0] === code);
  const v = p ? Number(p[1]) : NaN;
  return Number.isFinite(v) ? v : dflt;
};
const str = (e: Ent, code: number, dflt = "") => e.pairs.find((x) => x[0] === code)?.[1].trim() ?? dflt;

/** Split a run of pairs (from an ENTITIES or BLOCK body) into entities. */
function entitiesOf(pairs: Pair[]): Ent[] {
  const out: Ent[] = [];
  let cur: Ent | null = null;
  let parent: Ent | null = null; // INSERT with ATTRIBs, or POLYLINE with VERTEXes
  for (const [code, raw] of pairs) {
    if (code === 0) {
      const type = raw.trim();
      if (type === "SEQEND") {
        parent = null;
        cur = null;
        continue;
      }
      const ent: Ent = { type, pairs: [] };
      if (parent && (type === "ATTRIB" || type === "VERTEX")) {
        (type === "ATTRIB" ? (parent.attribs ??= []) : (parent.vertices ??= [])).push(ent);
      } else {
        parent = null;
        out.push(ent);
        if (type === "POLYLINE" || type === "INSERT") parent = ent;
      }
      cur = ent;
    } else if (cur) cur.pairs.push([code, raw]);
  }
  return out;
}

/** Plain text from MTEXT formatting codes. */
export function cleanMText(s: string): string {
  return s
    .replace(/\\P/g, " ")
    .replace(/\\[ACcFfHhQqTtWw][^;\\]*;/g, "")
    .replace(/\\S([^;]*?)[\^#/]([^;]*);/g, "$1/$2")
    .replace(/\\[LlOoKk]/g, "")
    .replace(/\\~/g, " ")
    .replace(/\\\\/g, "\\")
    .replace(/[{}]/g, "")
    .replace(/%%[cC]/g, "Ø")
    .replace(/%%[dD]/g, "°")
    .replace(/%%[pP]/g, "±")
    .replace(/\s+/g, " ")
    .trim();
}

function arcPts(cx: number, cy: number, r: number, a0: number, a1: number): Pt[] {
  let sweep = a1 - a0;
  while (sweep <= 0) sweep += 360;
  const n = Math.max(4, Math.ceil(sweep / 7.5));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = rad(a0 + (sweep * i) / n);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
}

/** Points of a polyline segment with a bulge (arc) between a and b. */
function bulgePts(a: Pt, b: Pt, bulge: number): Pt[] {
  if (!bulge) return [b];
  const theta = 4 * Math.atan(bulge);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d === 0) return [b];
  const r = d / (2 * Math.sin(theta / 2));
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const h = r * Math.cos(theta / 2);
  const nx = -(b.y - a.y) / d;
  const ny = (b.x - a.x) / d;
  const cx = mx + nx * h;
  const cy = my + ny * h;
  const start = Math.atan2(a.y - cy, a.x - cx);
  const n = Math.max(2, Math.ceil(Math.abs(theta) / rad(10)));
  const rr = Math.abs(r);
  const pts: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const t = start + (theta * i) / n;
    pts.push({ x: cx + rr * Math.cos(t), y: cy + rr * Math.sin(t) });
  }
  pts[pts.length - 1] = b;
  return pts;
}

/** Mirror for entities whose extrusion points down (common after MIRROR in AutoCAD). */
const ocs = (e: Ent): M => (num(e, 230, 1) < 0 ? [-1, 0, 0, 1, 0, 0] : I);

type Blocks = Map<string, { base: Pt; ents: Ent[] }>;

export function parseDxf(text: string): Drawing {
  const pairs = pairsOf(text);
  // Sections
  const sections = new Map<string, Pair[]>();
  const blocks: Blocks = new Map();
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i]![0] === 0 && pairs[i]![1].trim() === "SECTION" && pairs[i + 1]?.[0] === 2) {
      const name = pairs[i + 1]![1].trim();
      let j = i + 2;
      while (j < pairs.length && !(pairs[j]![0] === 0 && pairs[j]![1].trim() === "ENDSEC")) j++;
      sections.set(name, pairs.slice(i + 2, j));
      i = j;
    }
  }
  const ents = sections.get("ENTITIES");
  if (!ents) throw new DxfError("No drawing found in this DXF file.");

  const blockPairs = sections.get("BLOCKS") ?? [];
  for (let i = 0; i < blockPairs.length; i++) {
    if (blockPairs[i]![0] === 0 && blockPairs[i]![1].trim() === "BLOCK") {
      let j = i + 1;
      const head: Pair[] = [];
      while (j < blockPairs.length && blockPairs[j]![0] !== 0) head.push(blockPairs[j++]!);
      const start = j;
      while (j < blockPairs.length && !(blockPairs[j]![0] === 0 && blockPairs[j]![1].trim() === "ENDBLK")) j++;
      const he: Ent = { type: "BLOCK", pairs: head };
      blocks.set(str(he, 2), { base: { x: num(he, 10), y: num(he, 20) }, ents: entitiesOf(blockPairs.slice(start, j)) });
      i = j;
    }
  }

  const paths: Path[] = [];
  const labels: Label[] = [];
  const LIMIT = 400_000; // points, to keep huge drawings responsive
  let total = 0;
  const push = (layer: string, pts: Pt[], closed: boolean, m: M) => {
    if (pts.length < 2 || total > LIMIT) return;
    total += pts.length;
    paths.push({ layer, pts: pts.map((p) => apply(m, p)), closed });
  };
  const label = (layer: string, raw: string, local: Pt, height: number, rotation: number, width: number, m: M, anchor: "bl" | "center" | Pt) => {
    const text = raw.trim();
    if (!text || !Number.isFinite(local.x)) return;
    const p = apply(m, local);
    // Scale of the transform, for the height on the drawing
    const s = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
    const ang = rotation + (Math.atan2(m[1], m[0]) * 180) / Math.PI;
    let c: Pt;
    if (anchor === "center") c = local;
    else if (anchor === "bl") {
      const r = rad(rotation);
      c = { x: local.x + (Math.cos(r) * width) / 2 - (Math.sin(r) * height) / 2, y: local.y + (Math.sin(r) * width) / 2 + (Math.cos(r) * height) / 2 };
    } else c = anchor;
    const cp = apply(m, c);
    labels.push({ layer, text, x: p.x, y: p.y, height: height * s, rotation: ang, cx: cp.x, cy: cp.y });
  };

  const walk = (list: Ent[], m: M, inherited: string, depth: number) => {
    for (const e of list) {
      let layer = str(e, 8, "0");
      if (layer === "0" && inherited) layer = inherited; // block contents on layer 0 take the insert's layer
      const mm = mul(m, ocs(e));
      switch (e.type) {
        case "LINE":
          push(layer, [{ x: num(e, 10), y: num(e, 20) }, { x: num(e, 11), y: num(e, 21) }], false, mm);
          break;
        case "LWPOLYLINE": {
          const vs: { p: Pt; b: number }[] = [];
          for (const [c, v] of e.pairs) {
            if (c === 10) vs.push({ p: { x: Number(v), y: 0 }, b: 0 });
            else if (c === 20 && vs.length) vs[vs.length - 1]!.p.y = Number(v);
            else if (c === 42 && vs.length) vs[vs.length - 1]!.b = Number(v);
          }
          const closed = (num(e, 70) & 1) === 1;
          const pts: Pt[] = vs.length ? [vs[0]!.p] : [];
          for (let k = 0; k + 1 < vs.length; k++) pts.push(...bulgePts(vs[k]!.p, vs[k + 1]!.p, vs[k]!.b));
          if (closed && vs.length > 1) pts.push(...bulgePts(vs[vs.length - 1]!.p, vs[0]!.p, vs[vs.length - 1]!.b));
          push(layer, pts, closed, mm);
          break;
        }
        case "POLYLINE": {
          const vs = (e.vertices ?? []).filter((v) => !(num(v, 70) & 16)).map((v) => ({ p: { x: num(v, 10), y: num(v, 20) }, b: num(v, 42) }));
          const closed = (num(e, 70) & 1) === 1;
          const pts: Pt[] = vs.length ? [vs[0]!.p] : [];
          for (let k = 0; k + 1 < vs.length; k++) pts.push(...bulgePts(vs[k]!.p, vs[k + 1]!.p, vs[k]!.b));
          if (closed && vs.length > 1) pts.push(...bulgePts(vs[vs.length - 1]!.p, vs[0]!.p, vs[vs.length - 1]!.b));
          push(layer, pts, closed, mm);
          break;
        }
        case "CIRCLE":
          push(layer, arcPts(num(e, 10), num(e, 20), num(e, 40), 0, 360), true, mm);
          break;
        case "ARC":
          push(layer, arcPts(num(e, 10), num(e, 20), num(e, 40), num(e, 50), num(e, 51)), false, mm);
          break;
        case "ELLIPSE": {
          const cx = num(e, 10), cy = num(e, 20), mx = num(e, 11), my = num(e, 21), ratio = num(e, 40, 1);
          let t0 = num(e, 41), t1 = num(e, 42, Math.PI * 2);
          while (t1 <= t0) t1 += Math.PI * 2;
          const n = Math.max(8, Math.ceil(((t1 - t0) / (Math.PI * 2)) * 64));
          const pts = Array.from({ length: n + 1 }, (_, k) => {
            const t = t0 + ((t1 - t0) * k) / n;
            return { x: cx + mx * Math.cos(t) - my * ratio * Math.sin(t), y: cy + my * Math.cos(t) + mx * ratio * Math.sin(t) };
          });
          push(layer, pts, false, mm);
          break;
        }
        case "SPLINE": {
          // Fit points if present (the curve passes through them), else the control polygon
          const fit: Pt[] = [];
          const ctrl: Pt[] = [];
          for (const [c, v] of e.pairs) {
            if (c === 11) fit.push({ x: Number(v), y: 0 });
            else if (c === 21 && fit.length) fit[fit.length - 1]!.y = Number(v);
            else if (c === 10) ctrl.push({ x: Number(v), y: 0 });
            else if (c === 20 && ctrl.length) ctrl[ctrl.length - 1]!.y = Number(v);
          }
          push(layer, fit.length >= 2 ? fit : ctrl, (num(e, 70) & 1) === 1, mm);
          break;
        }
        case "SOLID":
        case "3DFACE": {
          const p = [10, 11, 12, 13].map((c) => ({ x: num(e, c), y: num(e, c + 10) }));
          push(layer, e.type === "SOLID" ? [p[0]!, p[1]!, p[3]!, p[2]!] : p, true, mm);
          break;
        }
        case "TEXT": {
          const h = num(e, 40, 1);
          const t = cleanMText(str(e, 1));
          const w = t.length * h * 0.6;
          const h72 = num(e, 72), v73 = num(e, 73);
          const aligned = h72 !== 0 || v73 !== 0;
          const ins = aligned ? { x: num(e, 11), y: num(e, 21) } : { x: num(e, 10), y: num(e, 20) };
          const r = num(e, 50);
          let anchor: "bl" | Pt = "bl";
          if (aligned) {
            const fx = h72 === 1 || h72 === 4 ? 0 : h72 === 2 ? -0.5 : h72 === 0 ? 0.5 : 0;
            const fy = v73 === 3 ? -0.5 : v73 === 2 ? 0 : v73 === 1 ? 0.5 : 0.5;
            const rr = rad(r);
            const dx = fx * w, dy = fy * h;
            anchor = { x: ins.x + Math.cos(rr) * dx - Math.sin(rr) * dy, y: ins.y + Math.sin(rr) * dx + Math.cos(rr) * dy };
          }
          label(layer, t, { x: num(e, 10), y: num(e, 20) }, h, r, w, mm, anchor);
          break;
        }
        case "MTEXT": {
          const h = num(e, 40, 1);
          const raw = e.pairs.filter((p) => p[0] === 3).map((p) => p[1]).join("") + str(e, 1);
          const t = cleanMText(raw);
          const att = num(e, 71, 1);
          let r = num(e, 50);
          if (!e.pairs.some((p) => p[0] === 50) && e.pairs.some((p) => p[0] === 11)) r = (Math.atan2(num(e, 21), num(e, 11, 1)) * 180) / Math.PI;
          const w = Math.min(t.length * h * 0.6, num(e, 41) || Infinity);
          const col = (att - 1) % 3; // 0 left, 1 centre, 2 right
          const row = Math.floor((att - 1) / 3); // 0 top, 1 middle, 2 bottom
          const dx = (0.5 - col / 2) * w, dy = (row / 2 - 0.5) * h;
          const rr = rad(r);
          const ins = { x: num(e, 10), y: num(e, 20) };
          const c = { x: ins.x + Math.cos(rr) * dx - Math.sin(rr) * dy, y: ins.y + Math.sin(rr) * dx + Math.cos(rr) * dy };
          // Draw from the top-left corner
          const tl = { x: ins.x + Math.cos(rr) * (dx - w / 2) - Math.sin(rr) * (dy - h / 2), y: ins.y + Math.sin(rr) * (dx - w / 2) + Math.cos(rr) * (dy - h / 2) };
          label(layer, t, tl, h, r, w, mm, c);
          break;
        }
        case "INSERT":
        case "DIMENSION": {
          const block = blocks.get(str(e, 2));
          if (block && depth < 12) {
            if (e.type === "INSERT") {
              const sx = num(e, 41, 1), sy = num(e, 42, 1), r = rad(num(e, 50));
              const cols = Math.max(1, num(e, 70, 1)), rows = Math.max(1, num(e, 71, 1));
              const dc = num(e, 44), dr = num(e, 45);
              for (let ci = 0; ci < Math.min(cols, 100); ci++)
                for (let ri = 0; ri < Math.min(rows, 100); ri++) {
                  const ox = ci * dc, oy = ri * dr;
                  const t: M = [Math.cos(r) * sx, Math.sin(r) * sx, -Math.sin(r) * sy, Math.cos(r) * sy, num(e, 10) + Math.cos(r) * ox - Math.sin(r) * oy, num(e, 20) + Math.sin(r) * ox + Math.cos(r) * oy];
                  walk(block.ents, mul(mm, mul(t, [1, 0, 0, 1, -block.base.x, -block.base.y])), layer, depth + 1);
                }
            } else walk(block.ents, mm, layer, depth + 1);
          }
          // ATTRIBs are already in world (OCS) coordinates of the insert's parent
          for (const a of e.attribs ?? []) {
            if (num(a, 70) & 1) continue; // invisible
            walk([{ ...a, type: "TEXT" }], m, layer, depth + 1);
          }
          break;
        }
      }
    }
  };
  walk(entitiesOf(ents), I, "", 0);

  const counts = new Map<string, number>();
  for (const p of paths) counts.set(p.layer, (counts.get(p.layer) ?? 0) + 1);
  for (const l of labels) counts.set(l.layer, (counts.get(l.layer) ?? 0) + 1);
  if (!paths.length && !labels.length) throw new DxfError("The drawing is empty, or uses only elements this importer can't read (3D solids, images).");
  return {
    paths,
    labels,
    layers: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export type Box = { minX: number; minY: number; maxX: number; maxY: number };

/** Extent of the visible drawing. Ignores stray elements far outside the main drawing. */
export function extentOf(d: Pick<Drawing, "paths" | "labels">, visible: (layer: string) => boolean): Box | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of d.paths) if (visible(p.layer)) for (const q of p.pts) (xs.push(q.x), ys.push(q.y));
  for (const l of d.labels) if (visible(l.layer)) (xs.push(l.cx), ys.push(l.cy));
  if (!xs.length) return null;
  const sx = [...xs].sort((a, b) => a - b);
  const sy = [...ys].sort((a, b) => a - b);
  const q = (arr: number[], f: number) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(arr.length * f)))]!;
  const range = (arr: number[]) => {
    const lo = q(arr, 0.01), hi = q(arr, 0.99);
    const pad = (hi - lo) * 1.5 || 1;
    // Keep anything reasonably near the core; drop strays far away (a classic CAD leftover)
    const inside = arr.filter((v) => v >= lo - pad && v <= hi + pad);
    return [inside[0]!, inside[inside.length - 1]!] as const;
  };
  const [minX, maxX] = range(sx);
  const [minY, maxY] = range(sy);
  const w = maxX - minX || 1, h = maxY - minY || 1;
  const m = Math.max(w, h) * 0.02;
  return { minX: minX - m, minY: minY - m, maxX: maxX + m, maxY: maxY + m };
}

/** Normalised seat name for matching: "WS-01", "ws_01" and "WS 01" all become "ws01". */
export const seatKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Labels that look like seat or room numbers: WS_01, CAB-3, MR1, HD 12, 101A. */
export const SEAT_LABEL = /^([A-Za-z]{1,8})[ _\-.]?(\d{1,4}[A-Za-z]?)$/;

export function guessKind(prefix: string): "DESK" | "CABIN" | "ROOM" | "OTHER" {
  const p = prefix.toUpperCase();
  if (/^(CAB|CB|C|CABIN|MC|PC|OFF|OFFICE)$/.test(p)) return "CABIN";
  if (/^(MR|BR|CR|CONF|MEET|BOARD|TR|ROOM|DR)$/.test(p)) return "ROOM";
  if (/^(WS|W|HD|DB|DBW|D|DESK|SEAT|S|FD|FW|OW|CW|WK)$/.test(p)) return "DESK";
  return "DESK";
}

export type SeatSpot = { label: Label; box: { x: number; y: number; w: number; h: number } };

/**
 * Where each label's seat is on the plan, in percent of the extent: the smallest
 * closed outline around the label (desk, cabin or room), else a box around the text.
 */
export function seatBoxes(d: Drawing, labels: Label[], ext: Box, visible: (layer: string) => boolean): SeatSpot[] {
  const W = ext.maxX - ext.minX, H = ext.maxY - ext.minY;
  const outlines = d.paths
    .filter((p) => p.closed && visible(p.layer) && p.pts.length >= 3)
    .map((p) => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const q of p.pts) {
        if (q.x < minX) minX = q.x;
        if (q.x > maxX) maxX = q.x;
        if (q.y < minY) minY = q.y;
        if (q.y > maxY) maxY = q.y;
      }
      return { minX, minY, maxX, maxY, area: (maxX - minX) * (maxY - minY) };
    })
    .filter((b) => b.area > 0 && b.area < W * H * 0.25)
    .sort((a, b) => a.area - b.area);
  const pct = (b: Box) => ({
    x: ((b.minX - ext.minX) / W) * 100,
    y: ((ext.maxY - b.maxY) / H) * 100,
    w: ((b.maxX - b.minX) / W) * 100,
    h: ((b.maxY - b.minY) / H) * 100,
  });
  return labels.map((l) => {
    const minSide = l.height * 1.5;
    const hit = outlines.find(
      (b) => l.cx > b.minX && l.cx < b.maxX && l.cy > b.minY && l.cy < b.maxY && b.maxX - b.minX >= minSide && b.maxY - b.minY >= minSide,
    );
    let box: Box;
    if (hit) box = hit;
    else {
      const half = Math.max(l.text.length * l.height * 0.4, l.height * 1.2, Math.max(W, H) * 0.008);
      const halfH = Math.max(l.height * 1.2, Math.max(W, H) * 0.008);
      box = { minX: l.cx - half, maxX: l.cx + half, minY: l.cy - halfH, maxY: l.cy + halfH };
    }
    const p = pct(box);
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const w = clamp(p.w, 0.4, 100), h = clamp(p.h, 0.4, 100);
    return { label: l, box: { x: clamp(p.x, 0, 100 - w), y: clamp(p.y, 0, 100 - h), w, h } };
  });
}

/** Draw the visible drawing on a canvas (white background, dark lines, optional text). */
export function renderDrawing(
  ctx: CanvasRenderingContext2D,
  d: Drawing,
  ext: Box,
  width: number,
  height: number,
  visible: (layer: string) => boolean,
  opts: { text: boolean; lineWidth?: number },
) {
  const s = Math.min(width / (ext.maxX - ext.minX), height / (ext.maxY - ext.minY));
  const tx = (x: number) => (x - ext.minX) * s;
  const ty = (y: number) => (ext.maxY - y) * s;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = opts.lineWidth ?? Math.max(1, width / 1800);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const p of d.paths) {
    if (!visible(p.layer)) continue;
    ctx.moveTo(tx(p.pts[0]!.x), ty(p.pts[0]!.y));
    for (let i = 1; i < p.pts.length; i++) ctx.lineTo(tx(p.pts[i]!.x), ty(p.pts[i]!.y));
    if (p.closed) ctx.closePath();
  }
  ctx.stroke();
  if (!opts.text) return;
  ctx.fillStyle = "#334155";
  ctx.textBaseline = "alphabetic";
  for (const l of d.labels) {
    if (!visible(l.layer)) continue;
    const px = l.height * s;
    if (px < 5) continue;
    ctx.save();
    ctx.translate(tx(l.x), ty(l.y));
    ctx.rotate(-rad(l.rotation));
    ctx.font = `${Math.min(px, 200)}px Arial, sans-serif`;
    ctx.fillText(l.text, 0, 0);
    ctx.restore();
  }
}
