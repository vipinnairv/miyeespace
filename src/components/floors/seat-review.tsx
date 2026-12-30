"use client";

import { useEffect, useMemo, useState } from "react";
import { Wand2 } from "lucide-react";
import { createSeatsFromDrawing, saveSeatPositions } from "@/lib/actions/floors";
import { guessKind, SEAT_LABEL, seatKey } from "@/lib/dxf";
import { SEAT_KIND_LABEL, type SeatKind } from "@/lib/floors";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/input";

export type Box = { x: number; y: number; w: number; h: number };
/** A seat or room found on a plan: its label and where it is (percent of the plan). */
export type Found = { text: string; box: Box; kind?: SeatKind };
export type ReviewSeat = { id: string; name: string; placed: boolean };
export type ReviewUnit = { id: string; name: string };
type GroupOpt = { include: boolean; kind: SeatKind; unit: string };
type Group = { key: string; title: string; items: Found[] };

/** Group key: the label's letters (WS, CAB …), or the seat type for names like "Boardroom". */
function groupOf(f: Found): { key: string; title: string } {
  const m = f.text.match(SEAT_LABEL);
  if (m?.[1]) return { key: m[1].toUpperCase(), title: m[1].toUpperCase() };
  const kind = f.kind ?? "ROOM";
  return { key: `#${kind}`, title: `Named ${SEAT_KIND_LABEL[kind].toLowerCase()}s` };
}

/** Match found labels to existing seats, and group the rest into new seats to create. */
export function useSeatReview(found: Found[], seats: ReviewSeat[], units: ReviewUnit[]) {
  const { matched, groups } = useMemo(() => {
    const byKey = new Map(seats.map((s) => [seatKey(s.name), s]));
    const seen = new Set<string>();
    const matched: (Found & { seat: ReviewSeat })[] = [];
    const byGroup = new Map<string, Group>();
    for (const f of found) {
      const k = seatKey(f.text);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      const seat = byKey.get(k);
      if (seat) {
        matched.push({ ...f, seat });
        continue;
      }
      const g = groupOf(f);
      const cur = byGroup.get(g.key) ?? { ...g, items: [] };
      cur.items.push(f);
      byGroup.set(g.key, cur);
    }
    const groups = [...byGroup.values()]
      .map((g) => ({ ...g, items: g.items.sort((a, b) => a.text.localeCompare(b.text, undefined, { numeric: true })) }))
      .sort((a, b) => b.items.length - a.items.length);
    return { matched, groups };
  }, [found, seats]);

  const [placeExisting, setPlaceExisting] = useState(true);
  const [opts, setOpts] = useState<Record<string, GroupOpt>>({});
  useEffect(() => {
    setOpts((prev) => {
      const next = { ...prev };
      for (const g of groups) {
        if (next[g.key]) continue;
        // Most common type the finder suggested, else a guess from the letters
        const counts = new Map<SeatKind, number>();
        for (const f of g.items) if (f.kind) counts.set(f.kind, (counts.get(f.kind) ?? 0) + 1);
        const suggested = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
        const kind = suggested ?? (g.key.startsWith("#") ? "ROOM" : guessKind(g.key));
        next[g.key] = { include: g.items.length >= 2 || g.key.startsWith("#"), kind, unit: units.length === 1 && groups.length === 1 ? units[0]!.id : "new" };
      }
      return next;
    });
  }, [groups, units]);

  const newCount = groups.reduce((n, g) => n + (opts[g.key]?.include ? g.items.length : 0), 0);
  const placedCount = placeExisting ? matched.length : 0;

  /** Save positions of matched seats and create the chosen new ones. Returns messages, or throws with a readable error. */
  async function commit(floorId: string): Promise<string[]> {
    const notes: string[] = [];
    if (placeExisting && matched.length) {
      const r = await saveSeatPositions(floorId, matched.map((m) => ({ id: m.seat.id, ...m.box })));
      if (!r.ok) throw new Error(r.message);
      notes.push(`${matched.length} existing seat${matched.length === 1 ? "" : "s"} placed`);
    }
    const chosen = groups.filter((g) => opts[g.key]?.include);
    if (chosen.length) {
      const r = await createSeatsFromDrawing(
        floorId,
        chosen.map((g) => {
          const o = opts[g.key]!;
          const kindWord = SEAT_KIND_LABEL[o.kind].split(" /")[0];
          return {
            unitId: o.unit === "new" ? null : o.unit,
            newUnit: o.unit === "new" ? (g.key.startsWith("#") ? `${kindWord}s` : `${g.key} · ${kindWord}`) : null,
            kind: o.kind,
            seats: g.items.map((f) => ({ name: f.text.slice(0, 60), ...f.box })),
          };
        }),
      );
      if (!r.ok) throw new Error(r.message);
      notes.push(r.message.replace(/\.$/, ""));
    }
    return notes;
  }

  return { matched, groups, opts, setOpts, placeExisting, setPlaceExisting, newCount, placedCount, commit };
}

export type SeatReview = ReturnType<typeof useSeatReview>;

/** Overlay colours used in previews: existing seats green, new seats blue. */
export const REVIEW_COLORS = { existing: { fill: "rgba(5,150,105,.25)", stroke: "#059669" }, created: { fill: "rgba(37,99,235,.22)", stroke: "#2563eb" } };

/** Boxes to draw on a preview, in percent. */
export function reviewBoxes(r: SeatReview) {
  const out: { box: Box; text: string; tone: keyof typeof REVIEW_COLORS }[] = [];
  if (r.placeExisting) r.matched.forEach((m) => out.push({ box: m.box, text: m.seat.name, tone: "existing" }));
  for (const g of r.groups) if (r.opts[g.key]?.include) g.items.forEach((f) => out.push({ box: f.box, text: f.text, tone: "created" }));
  return out;
}

export function SeatReviewPanel({ review, units }: { review: SeatReview; units: ReviewUnit[] }) {
  const { matched, groups, opts, setOpts, placeExisting, setPlaceExisting } = review;
  return (
    <section>
      <h4 className="mb-2 flex items-center gap-1.5 font-semibold">
        <Wand2 className="size-4" /> Seats found
      </h4>
      {matched.length > 0 && (
        <label className="mb-2 flex items-start gap-2">
          <input type="checkbox" checked={placeExisting} onChange={(e) => setPlaceExisting(e.target.checked)} className="mt-1" />
          <span>
            Place <b>{matched.length}</b> existing seat{matched.length === 1 ? "" : "s"} <span className="text-success">(green)</span>
          </span>
        </label>
      )}
      {groups.length === 0 && matched.length === 0 && (
        <p className="text-xs text-muted-foreground">No seat labels found. You can still use the plan and place seats by hand.</p>
      )}
      {groups.length > 0 && (
        <p className="mb-2 text-xs text-muted-foreground">
          New seats to create <span className="text-primary">(blue)</span>:
        </p>
      )}
      <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
        {groups.map((g) => {
          const o = opts[g.key];
          if (!o) return null;
          const set = (patch: Partial<GroupOpt>) => setOpts((prev) => ({ ...prev, [g.key]: { ...o, ...patch } }));
          return (
            <div key={g.key} className={cn("rounded-md border p-2", o.include && "border-primary/40 bg-primary-soft/40")}>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={o.include} onChange={(e) => set({ include: e.target.checked })} aria-label={`Create ${g.title} seats`} />
                <span className="font-semibold">{g.title}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {g.items.length} · {g.items[0]?.text}
                  {g.items.length > 1 ? ` … ${g.items.at(-1)!.text}` : ""}
                </span>
              </label>
              {o.include && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Select aria-label={`${g.title} seat type`} value={o.kind} onChange={(e) => set({ kind: e.target.value as SeatKind })}>
                    {(Object.keys(SEAT_KIND_LABEL) as SeatKind[]).map((k) => (
                      <option key={k} value={k}>
                        {SEAT_KIND_LABEL[k]}
                      </option>
                    ))}
                  </Select>
                  <Select aria-label={`${g.title} unit`} value={o.unit} onChange={(e) => set({ unit: e.target.value })}>
                    <option value="new">New unit</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
