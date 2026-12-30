"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Grid3x3, MousePointerClick, RotateCcw, Save, Search, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { saveSeatPositions } from "@/lib/actions/floors";
import { byName, seatLabelFont, type SeatKind } from "@/lib/floors";
import { useImageAspect } from "@/hooks/use-image-aspect";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

type Pos = { x: number; y: number; w: number; h: number };
export type EditorSeat = { id: string; name: string; unitId: string; kind: SeatKind; pos: Pos | null };
export type EditorUnit = { id: string; name: string; color: string | null };

type Drag =
  | { type: "draw"; startX: number; startY: number; curX: number; curY: number; fill: boolean }
  | { type: "move"; id: string; offX: number; offY: number; moved: boolean }
  | { type: "resize"; id: string; anchorX: number; anchorY: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const same = (a: Pos | null, b: Pos | null) =>
  a === b || (!!a && !!b && Math.abs(a.x - b.x) < 0.001 && Math.abs(a.y - b.y) < 0.001 && Math.abs(a.w - b.w) < 0.001 && Math.abs(a.h - b.h) < 0.001);

export function PlanEditor({ floorId, planUrl, units, seats }: { floorId: string; planUrl: string; units: EditorUnit[]; seats: EditorSeat[] }) {
  const initial = useMemo(() => new Map(seats.map((s) => [s.id, s.pos])), [seats]);
  const [pos, setPos] = useState<Map<string, Pos | null>>(() => new Map(initial));
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [onlyUnplaced, setOnlyUnplaced] = useState(false);
  const [fillUnit, setFillUnit] = useState("");
  const [zoom, setZoom] = useState(1);
  const { aspect, imgProps } = useImageAspect();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [saving, startSave] = useTransition();
  const lastSize = useRef<{ w: number; h: number }>({ w: 2.5, h: 2.5 });
  const planRef = useRef<HTMLDivElement>(null);

  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const ordered = useMemo(
    () => [...seats].sort((a, b) => units.findIndex((u) => u.id === a.unitId) - units.findIndex((u) => u.id === b.unitId) || byName(a.name, b.name)),
    [seats, units],
  );
  const visible = ordered.filter(
    (s) =>
      (!unitFilter || s.unitId === unitFilter) &&
      (!onlyUnplaced || !pos.get(s.id)) &&
      (!query || s.name.toLowerCase().includes(query.toLowerCase())),
  );
  const changed = ordered.filter((s) => !same(pos.get(s.id) ?? null, initial.get(s.id) ?? null));
  const placedCount = ordered.filter((s) => pos.get(s.id)).length;

  useEffect(() => {
    if (!changed.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed.length]);

  const setOne = useCallback((id: string, p: Pos | null) => setPos((prev) => new Map(prev).set(id, p)), []);

  const nextUnplaced = useCallback(
    (after: string) => {
      const i = ordered.findIndex((s) => s.id === after);
      const rest = [...ordered.slice(i + 1), ...ordered.slice(0, i)];
      return rest.find((s) => !pos.get(s.id) && s.id !== after && (!unitFilter || s.unitId === unitFilter))?.id ?? null;
    },
    [ordered, pos, unitFilter],
  );

  /** Pointer position as % of the plan. */
  const pct = (e: { clientX: number; clientY: number }) => {
    const r = planRef.current!.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((e.clientY - r.top) / r.height) * 100, 0, 100) };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const seatId = target.closest<HTMLElement>("[data-seat]")?.dataset.seat;
    const p = pct(e);
    planRef.current!.setPointerCapture(e.pointerId);
    if (seatId && target.dataset.handle) {
      const cur = pos.get(seatId)!;
      setSelected(seatId);
      setDrag({ type: "resize", id: seatId, anchorX: cur.x, anchorY: cur.y });
    } else if (seatId) {
      const cur = pos.get(seatId)!;
      setSelected(seatId);
      setDrag({ type: "move", id: seatId, offX: p.x - cur.x, offY: p.y - cur.y, moved: false });
    } else if (fillUnit || selected) {
      setDrag({ type: "draw", startX: p.x, startY: p.y, curX: p.x, curY: p.y, fill: !!fillUnit });
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = pct(e);
    if (drag.type === "draw") setDrag({ ...drag, curX: p.x, curY: p.y });
    else if (drag.type === "move") {
      const cur = pos.get(drag.id)!;
      setOne(drag.id, { ...cur, x: clamp(p.x - drag.offX, 0, 100 - cur.w), y: clamp(p.y - drag.offY, 0, 100 - cur.h) });
      if (!drag.moved) setDrag({ ...drag, moved: true });
    } else {
      const cur = pos.get(drag.id)!;
      const w = clamp(p.x - drag.anchorX, 0.4, 100 - cur.x);
      const h = clamp(p.y - drag.anchorY, 0.4, 100 - cur.y);
      setOne(drag.id, { ...cur, w, h });
      lastSize.current = { w, h };
    }
  };

  const onPointerUp = () => {
    if (!drag) return;
    if (drag.type === "draw") {
      const x = Math.min(drag.startX, drag.curX);
      const y = Math.min(drag.startY, drag.curY);
      const w = Math.abs(drag.curX - drag.startX);
      const h = Math.abs(drag.curY - drag.startY);
      if (drag.fill) {
        if (w > 1 && h > 1) fillArea({ x, y, w, h });
      } else if (selected) {
        let box: Pos;
        if (w < 0.6 || h < 0.6) {
          // A click: drop a box of the last size, centred where clicked.
          const s = lastSize.current;
          box = { x: clamp(drag.startX - s.w / 2, 0, 100 - s.w), y: clamp(drag.startY - s.h / 2, 0, 100 - s.h), w: s.w, h: s.h };
        } else {
          box = { x, y, w, h };
          lastSize.current = { w, h };
        }
        const wasUnplaced = !pos.get(selected);
        setOne(selected, box);
        // Placing a new seat moves on to the next one not yet placed.
        if (wasUnplaced) {
          const next = nextUnplaced(selected);
          if (next) setSelected(next);
        }
      }
    }
    setDrag(null);
  };

  /** Lay out every seat of the chosen unit in a neat grid inside the drawn area. */
  const fillArea = (area: Pos) => {
    const list = ordered.filter((s) => s.unitId === fillUnit);
    if (!list.length) return;
    const r = planRef.current!.getBoundingClientRect();
    const aspect = (area.w * r.width) / (area.h * r.height);
    const cols = clamp(Math.round(Math.sqrt(list.length * aspect)), 1, list.length);
    const rows = Math.ceil(list.length / cols);
    const cw = area.w / cols;
    const ch = area.h / rows;
    setPos((prev) => {
      const next = new Map(prev);
      list.forEach((s, i) => {
        const c = i % cols;
        const rr = Math.floor(i / cols);
        next.set(s.id, { x: area.x + c * cw + cw * 0.08, y: area.y + rr * ch + ch * 0.08, w: cw * 0.84, h: ch * 0.84 });
      });
      return next;
    });
    lastSize.current = { w: cw * 0.84, h: ch * 0.84 };
    toast.success(`${list.length} seats of ${unitById.get(fillUnit)?.name} placed in ${rows} row${rows === 1 ? "" : "s"}. Drag any to adjust.`);
    setFillUnit("");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || (e.target as HTMLElement).closest("input, select, textarea")) return;
      const cur = pos.get(selected);
      const step = e.shiftKey ? 1 : 0.2;
      const move = (dx: number, dy: number) => {
        if (!cur) return;
        e.preventDefault();
        setOne(selected, { ...cur, x: clamp(cur.x + dx, 0, 100 - cur.w), y: clamp(cur.y + dy, 0, 100 - cur.h) });
      };
      if (e.key === "ArrowLeft") move(-step, 0);
      else if (e.key === "ArrowRight") move(step, 0);
      else if (e.key === "ArrowUp") move(0, -step);
      else if (e.key === "ArrowDown") move(0, step);
      else if ((e.key === "Delete" || e.key === "Backspace") && cur) {
        e.preventDefault();
        setOne(selected, null);
      } else if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, pos, setOne]);

  const save = () =>
    startSave(async () => {
      const payload = changed.map((s) => {
        const p = pos.get(s.id);
        return { id: s.id, x: p?.x ?? null, y: p?.y ?? null, w: p?.w ?? null, h: p?.h ?? null };
      });
      const r = await saveSeatPositions(floorId, payload);
      if (r.ok) {
        toast.success(r.message);
        payload.forEach((p) => initial.set(p.id, p.x == null ? null : { x: p.x, y: p.y!, w: p.w!, h: p.h! }));
        setPos((prev) => new Map(prev));
      } else toast.error(r.message);
    });

  const drawRect =
    drag?.type === "draw"
      ? { x: Math.min(drag.startX, drag.curX), y: Math.min(drag.startY, drag.curY), w: Math.abs(drag.curX - drag.startX), h: Math.abs(drag.curY - drag.startY) }
      : null;
  const selectedSeat = seats.find((s) => s.id === selected);

  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
      {/* Side panel */}
      <aside className="flex flex-col gap-3 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)]">
        <div className="rounded-lg border bg-card p-3 shadow-sm">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">
              {placedCount}/{ordered.length} placed
            </span>
            <span className={cn("text-xs", changed.length ? "font-semibold text-amber-700" : "text-muted-foreground")}>
              {changed.length ? `${changed.length} unsaved` : "All saved"}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${ordered.length ? (placedCount / ordered.length) * 100 : 0}%` }} />
          </div>
          <div className="mt-3 flex gap-2">
            <Button className="flex-1" onClick={save} disabled={saving || !changed.length}>
              <Save /> {saving ? "Saving…" : "Save"}
            </Button>
            <Button
              variant="outline"
              disabled={!changed.length}
              onClick={() => confirm("Undo all unsaved changes?") && setPos(new Map(initial))}
              aria-label="Undo unsaved changes"
              title="Undo unsaved changes"
            >
              <RotateCcw />
            </Button>
          </div>
        </div>

        <div className="rounded-lg border border-violet-200 bg-violet-50 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-violet-800">
            <Grid3x3 className="size-4" /> Fill an area with a unit
          </div>
          <p className="mt-1 text-xs text-violet-900/80">Pick a unit, then drag a box over its area on the plan. Its seats are laid out in rows.</p>
          <Select className="mt-2" value={fillUnit} onChange={(e) => setFillUnit(e.target.value)} aria-label="Unit to lay out">
            <option value="">Choose a unit…</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({seats.filter((s) => s.unitId === u.id).length})
              </option>
            ))}
          </Select>
        </div>

        <div className="flex min-h-0 flex-1 flex-col rounded-lg border bg-card shadow-sm">
          <div className="flex flex-col gap-2 border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a seat" className="pl-8" aria-label="Find a seat" />
            </div>
            <div className="flex gap-2">
              <Select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)} aria-label="Filter by unit" className="h-8 text-xs">
                <option value="">All units</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
              <label className="flex shrink-0 items-center gap-1.5 text-xs">
                <input type="checkbox" checked={onlyUnplaced} onChange={(e) => setOnlyUnplaced(e.target.checked)} className="size-3.5 accent-primary" />
                Not placed
              </label>
            </div>
          </div>
          <ul className="max-h-80 overflow-y-auto p-1.5 lg:max-h-none lg:flex-1" aria-label="Seats">
            {visible.map((s) => {
              const placed = !!pos.get(s.id);
              const color = unitById.get(s.unitId)?.color ?? "#6aabf1";
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(s.id === selected ? null : s.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                      s.id === selected ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                    )}
                  >
                    <span className="size-2.5 shrink-0 rounded-sm ring-1 ring-black/10" style={{ background: color }} aria-hidden />
                    <span className="flex-1 truncate font-medium">{s.name}</span>
                    <span className={cn("text-[11px]", s.id === selected ? "text-primary-foreground/80" : placed ? "text-emerald-700" : "text-muted-foreground")}>
                      {placed ? "Placed" : "—"}
                    </span>
                  </button>
                </li>
              );
            })}
            {!visible.length && <li className="p-3 text-center text-xs text-muted-foreground">No seats match.</li>}
          </ul>
        </div>
      </aside>

      {/* Plan */}
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm shadow-sm">
          <MousePointerClick className="size-4 text-primary" />
          <span className="min-w-0 flex-1 text-muted-foreground">
            {fillUnit ? (
              <>
                Drag a box over the area for <b className="text-foreground">{unitById.get(fillUnit)?.name}</b>.
              </>
            ) : selectedSeat ? (
              <>
                <b className="text-foreground">{selectedSeat.name}</b>: click or drag on the plan to place it. Drag to move, corner to resize, arrow keys to nudge, Delete to remove.
              </>
            ) : (
              "Pick a seat in the list, then click where it is on the plan."
            )}
          </span>
          {selectedSeat && pos.get(selectedSeat.id) && (
            <Button size="sm" variant="ghost" onClick={() => setOne(selectedSeat.id, null)}>
              <Trash2 /> Remove from plan
            </Button>
          )}
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" className="size-8" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} disabled={zoom <= 1} aria-label="Zoom out">
              <ZoomOut />
            </Button>
            <span className="w-11 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
            <Button size="icon" variant="ghost" className="size-8" onClick={() => setZoom((z) => Math.min(4, z + 0.5))} disabled={zoom >= 4} aria-label="Zoom in">
              <ZoomIn />
            </Button>
          </div>
        </div>
        <div className="overflow-auto rounded-lg border bg-white shadow-sm">
          <div
            ref={planRef}
            className={cn("relative touch-none select-none", (selected || fillUnit) && !drag ? "cursor-crosshair" : "")}
            style={{ width: `${zoom * 100}%`, containerType: "inline-size" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => setDrag(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded plan of any size */}
            <img src={planUrl} alt="Floor plan" className="block w-full" draggable={false} {...imgProps} />
            {ordered.map((s) => {
              const p = pos.get(s.id);
              if (!p) return null;
              const color = unitById.get(s.unitId)?.color ?? "#6aabf1";
              const isSel = s.id === selected;
              return (
                <div
                  key={s.id}
                  data-seat={s.id}
                  title={s.name}
                  className={cn(
                    "absolute flex cursor-move items-center justify-center overflow-hidden rounded-[3px] border leading-none font-bold text-slate-900",
                    isSel ? "z-10 ring-2 ring-accent ring-offset-1" : "",
                  )}
                  style={{
                    left: `${p.x}%`,
                    top: `${p.y}%`,
                    width: `${p.w}%`,
                    height: `${p.h}%`,
                    background: `color-mix(in srgb, ${color} ${isSel ? 70 : 45}%, white)`,
                    borderColor: color,
                    fontSize: seatLabelFont(s.name, p.w, p.h, aspect),
                  }}
                >
                  <span className="pointer-events-none whitespace-nowrap">{s.name}</span>
                  {isSel && <span data-handle="1" className="absolute right-0 bottom-0 size-2.5 cursor-se-resize rounded-tl-sm bg-accent" />}
                </div>
              );
            })}
            {drawRect && (
              <div
                className={cn("pointer-events-none absolute rounded-sm border-2 border-dashed", drag?.type === "draw" && drag.fill ? "border-violet-600 bg-violet-500/15" : "border-primary bg-primary/15")}
                style={{ left: `${drawRect.x}%`, top: `${drawRect.y}%`, width: `${drawRect.w}%`, height: `${drawRect.h}%` }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
