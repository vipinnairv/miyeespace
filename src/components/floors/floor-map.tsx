"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, LayoutGrid, Map as MapIcon, Search, X, ZoomIn, ZoomOut } from "lucide-react";
import { SEAT_KIND_SHORT, byName, colorFor, seatLabelFont, type SeatKind } from "@/lib/floors";
import { useImageAspect } from "@/hooks/use-image-aspect";
import { cn, ddmmyyyy } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type MapSeat = {
  id: string;
  name: string;
  unitId: string;
  kind: SeatKind;
  planName: string | null;
  spaceId: string | null;
  capacity: number;
  isActive: boolean;
  description: string | null;
  pos: { x: number; y: number; w: number; h: number } | null;
  occupant: { startupId: string | null; name: string | null; mine: boolean; from: string; to: string | null } | null;
};
export type MapUnit = { id: string; name: string; color: string | null };

type Filter = "all" | "vacant" | "occupied" | "rooms";
type Status = "vacant" | "occupied" | "mine" | "room" | "room-busy" | "inactive";

const statusOf = (s: MapSeat, busy: Set<string>): Status => {
  if (!s.isActive) return "inactive";
  if (s.kind === "ROOM") return s.spaceId && busy.has(s.spaceId) ? "room-busy" : "room";
  if (!s.occupant) return "vacant";
  return s.occupant.mine ? "mine" : "occupied";
};

export function FloorMap({
  planUrl,
  units,
  seats,
  busyRooms,
  isToday,
  isAdmin,
}: {
  planUrl: string | null;
  units: MapUnit[];
  seats: MapSeat[];
  busyRooms: string[];
  isToday: boolean;
  isAdmin: boolean;
}) {
  const busy = useMemo(() => new Set(busyRooms), [busyRooms]);
  const placed = seats.filter((s) => s.pos);
  const [view, setView] = useState<"plan" | "list">(planUrl && placed.length ? "plan" : "list");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [focusStartup, setFocusStartup] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const { aspect, imgProps } = useImageAspect();
  // On a phone the plan is too small to read: open on the seat list.
  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) setView("list");
  }, []);

  // One colour per startup on this floor, stable by name.
  const startups = useMemo(() => {
    const m = new Map<string, { id: string; name: string; seats: number }>();
    for (const s of seats) {
      const o = s.occupant;
      if (o?.startupId && o.name) {
        const cur = m.get(o.startupId) ?? { id: o.startupId, name: o.name, seats: 0 };
        cur.seats++;
        m.set(o.startupId, cur);
      }
    }
    return [...m.values()].sort((a, b) => byName(a.name, b.name)).map((s, i) => ({ ...s, color: colorFor(i) }));
  }, [seats]);
  const colorOf = useMemo(() => new Map(startups.map((s) => [s.id, s.color])), [startups]);
  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const q = query.trim().toLowerCase();
  const matches = (s: MapSeat) => {
    const st = statusOf(s, busy);
    if (filter === "vacant" && st !== "vacant") return false;
    if (filter === "occupied" && st !== "occupied" && st !== "mine") return false;
    if (filter === "rooms" && st !== "room" && st !== "room-busy") return false;
    if (focusStartup && s.occupant?.startupId !== focusStartup) return false;
    if (q && !s.name.toLowerCase().includes(q) && !(s.occupant?.name ?? "").toLowerCase().includes(q) && !(unitById.get(s.unitId)?.name ?? "").toLowerCase().includes(q))
      return false;
    return true;
  };
  const anyFilter = filter !== "all" || !!q || !!focusStartup;

  const look = (s: MapSeat): { bg: string; border: string; text: string } => {
    const st = statusOf(s, busy);
    switch (st) {
      case "mine":
        return { bg: "var(--primary)", border: "var(--accent)", text: "#fff" };
      case "occupied": {
        const c = (s.occupant?.startupId && colorOf.get(s.occupant.startupId)) || "#64748b";
        return { bg: c, border: `color-mix(in srgb, ${c} 70%, black)`, text: "#fff" };
      }
      case "vacant":
        return { bg: "#ecfdf5", border: "#059669", text: "#065f46" };
      case "room":
        return { bg: "#e0f2fe", border: "#0284c7", text: "#075985" };
      case "room-busy":
        return { bg: "#ffe4e6", border: "#e11d48", text: "#9f1239" };
      default:
        return { bg: "repeating-linear-gradient(45deg,#f1f5f9 0 4px,#e2e8f0 4px 8px)", border: "#94a3b8", text: "#64748b" };
    }
  };

  const rentable = seats.filter((s) => s.isActive && s.kind !== "ROOM");
  const counts = {
    all: seats.length,
    vacant: rentable.filter((s) => !s.occupant).length,
    occupied: rentable.filter((s) => s.occupant).length,
    rooms: seats.filter((s) => s.kind === "ROOM").length,
  };
  const active = seats.find((s) => s.id === (pinned ?? hover));

  const details = (s: MapSeat) => {
    const st = statusOf(s, busy);
    const unit = unitById.get(s.unitId);
    return (
      <div className="flex flex-col gap-1.5 text-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-bold">{s.name}</div>
            <div className="text-xs text-muted-foreground">
              {unit?.name} · {s.planName ?? SEAT_KIND_SHORT[s.kind]}
              {s.capacity > 1 ? ` · ${s.capacity} people` : ""}
            </div>
          </div>
          {pinned === s.id && (
            <button type="button" onClick={() => setPinned(null)} aria-label="Close" className="rounded p-0.5 text-muted-foreground hover:bg-muted">
              <X className="size-4" />
            </button>
          )}
        </div>
        {st === "vacant" && <div className="font-semibold text-emerald-700">Vacant</div>}
        {st === "inactive" && <div className="text-muted-foreground">Not in use</div>}
        {(st === "occupied" || st === "mine") && (
          <div>
            <div className="font-semibold" style={{ color: st === "mine" ? "var(--primary)" : colorOf.get(s.occupant?.startupId ?? "") }}>
              {st === "mine" ? `${s.occupant?.name ?? "Your startup"} (you)` : (s.occupant?.name ?? "Occupied")}
            </div>
            {s.occupant && (
              <div className="text-xs text-muted-foreground">
                Since {ddmmyyyy(s.occupant.from)}
                {s.occupant.to ? ` · until ${ddmmyyyy(s.occupant.to)}` : ""}
              </div>
            )}
          </div>
        )}
        {(st === "room" || st === "room-busy") && (
          <div className="flex flex-col gap-1">
            <div className={cn("font-semibold", st === "room-busy" ? "text-rose-700" : "text-sky-700")}>
              {isToday ? (st === "room-busy" ? "In use now" : "Free now") : "Shared room"}
            </div>
            {s.spaceId && (
              <Link href={`/spaces/${s.spaceId}`} className="text-xs font-semibold text-primary hover:underline">
                See times and book →
              </Link>
            )}
          </div>
        )}
        {s.description && <div className="text-xs text-muted-foreground">{s.description}</div>}
        {isAdmin && s.occupant?.startupId && (
          <Link href={`/admin/startups/${s.occupant.startupId}`} className="text-xs font-semibold text-primary hover:underline">
            Open startup →
          </Link>
        )}
      </div>
    );
  };

  const filters: { key: Filter; label: string; dot: string }[] = [
    { key: "all", label: `All ${counts.all}`, dot: "bg-slate-400" },
    { key: "vacant", label: `Vacant ${counts.vacant}`, dot: "bg-emerald-500" },
    { key: "occupied", label: `Occupied ${counts.occupied}`, dot: "bg-violet-600" },
    { key: "rooms", label: `Rooms ${counts.rooms}`, dot: "bg-sky-500" },
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_17rem]">
      <div className="flex min-w-0 flex-col gap-3">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2 shadow-sm">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a seat, unit or startup" className="pl-8" aria-label="Search" />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  filter === f.key ? "border-primary bg-primary-soft text-primary" : "bg-card text-muted-foreground hover:bg-muted",
                )}
              >
                <span className={cn("size-2 rounded-full", f.dot)} aria-hidden /> {f.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1 rounded-md border p-0.5">
            <Button size="sm" variant={view === "plan" ? "default" : "ghost"} disabled={!planUrl} onClick={() => setView("plan")} className="h-7">
              <MapIcon /> Plan
            </Button>
            <Button size="sm" variant={view === "list" ? "default" : "ghost"} onClick={() => setView("list")} className="h-7">
              <LayoutGrid /> Seats
            </Button>
          </div>
        </div>

        {view === "plan" && planUrl ? (
          <div className="relative flex flex-col gap-2">
            <div className="overflow-auto rounded-lg border bg-white shadow-sm" onClick={(e) => e.target === e.currentTarget && setPinned(null)}>
              <div className="relative select-none" style={{ width: `${zoom * 100}%`, containerType: "inline-size" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded plan of any size */}
                <img src={planUrl} alt="Floor plan" className="block w-full" draggable={false} onClick={() => setPinned(null)} {...imgProps} />
                {placed.map((s) => {
                  const p = s.pos!;
                  const l = look(s);
                  const dim = anyFilter && !matches(s);
                  const isActive = active?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`${s.name}: ${s.occupant?.name ?? statusOf(s, busy)}`}
                      onMouseEnter={() => setHover(s.id)}
                      onMouseLeave={() => setHover((h) => (h === s.id ? null : h))}
                      onFocus={() => setHover(s.id)}
                      onClick={() => setPinned(s.id === pinned ? null : s.id)}
                      className={cn(
                        "absolute flex items-center justify-center overflow-hidden rounded-[3px] border-[1.5px] leading-none font-bold transition-[opacity,transform,box-shadow]",
                        dim ? "opacity-15" : "opacity-100",
                        isActive ? "z-10 scale-110 shadow-lg ring-2 ring-accent" : "hover:z-10 hover:scale-105",
                        statusOf(s, busy) === "mine" && "ring-2 ring-accent",
                      )}
                      style={{
                        left: `${p.x}%`,
                        top: `${p.y}%`,
                        width: `${p.w}%`,
                        height: `${p.h}%`,
                        background: l.bg,
                        borderColor: l.border,
                        color: l.text,
                        fontSize: seatLabelFont(s.name, p.w, p.h, aspect),
                      }}
                    >
                      <span className="pointer-events-none whitespace-nowrap">{s.name}</span>
                    </button>
                  );
                })}
                {active?.pos && (
                  <div
                    className="pointer-events-auto absolute z-20 w-60 rounded-lg border bg-card p-3 shadow-xl"
                    style={{
                      left: `${Math.min(active.pos.x + active.pos.w + 0.8, 100)}%`,
                      top: `${active.pos.y}%`,
                      transform: active.pos.x > 70 ? `translateX(calc(-100% - ${active.pos.w}% - 1.6%))` : undefined,
                    }}
                    role="dialog"
                    aria-label={active.name}
                  >
                    {details(active)}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {placed.length < seats.length && (
                  <>
                    {seats.length - placed.length} seat{seats.length - placed.length === 1 ? " isn't" : "s aren't"} on the plan yet; see them under Seats.
                  </>
                )}
              </span>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="ghost" className="size-7" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} disabled={zoom <= 1} aria-label="Zoom out">
                  <ZoomOut />
                </Button>
                <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
                <Button size="icon" variant="ghost" className="size-7" onClick={() => setZoom((z) => Math.min(4, z + 0.5))} disabled={zoom >= 4} aria-label="Zoom in">
                  <ZoomIn />
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {units.map((u) => {
              const list = seats.filter((s) => s.unitId === u.id).sort((a, b) => byName(a.name, b.name));
              const shown = list.filter((s) => !anyFilter || matches(s));
              if (!shown.length) return null;
              const taken = list.filter((s) => s.isActive && s.kind !== "ROOM" && s.occupant).length;
              const total = list.filter((s) => s.isActive && s.kind !== "ROOM").length;
              return (
                <section key={u.id} className="rounded-lg border bg-card p-4 shadow-sm">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="size-3 rounded-sm ring-1 ring-black/10" style={{ background: u.color ?? "var(--tone-blue)" }} aria-hidden />
                    <h3 className="font-semibold">{u.name}</h3>
                    {total > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {taken}/{total} occupied
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
                    {shown.map((s) => {
                      const l = look(s);
                      const st = statusOf(s, busy);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setPinned(s.id === pinned ? null : s.id)}
                          className={cn("flex min-h-14 flex-col items-start justify-center rounded-md border-[1.5px] px-2.5 py-1.5 text-left transition-shadow hover:shadow-md", pinned === s.id && "ring-2 ring-accent")}
                          style={{ background: l.bg, borderColor: l.border, color: l.text }}
                        >
                          <span className="text-xs font-bold">{s.name}</span>
                          <span className="w-full truncate text-[11px] opacity-90">
                            {st === "vacant"
                              ? "Vacant"
                              : st === "inactive"
                                ? "Not in use"
                                : st === "room"
                                  ? isToday ? "Free now" : "Room"
                                  : st === "room-busy"
                                    ? "In use now"
                                    : st === "mine"
                                      ? "Your seat"
                                      : (s.occupant?.name ?? "Occupied")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
            {!units.length && <p className="text-sm text-muted-foreground">No seats on this floor yet.</p>}
            {pinned && seats.find((s) => s.id === pinned) && (
              <div className="sticky bottom-3 z-10 rounded-lg border bg-card p-3 shadow-xl">{details(seats.find((s) => s.id === pinned)!)}</div>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <aside className="flex flex-col gap-3">
        <div className="rounded-lg border bg-card p-4 shadow-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Key</h3>
          <ul className="mt-2 grid grid-cols-2 gap-2 text-xs xl:grid-cols-1">
            {[
              { label: "Vacant", bg: "#ecfdf5", border: "#059669" },
              { label: "Occupied", bg: "linear-gradient(90deg,#2563eb 0 33%,#7c3aed 33% 66%,#0d9488 66%)", border: "#334155" },
              { label: "Your startup", bg: "var(--primary)", border: "var(--accent)" },
              { label: isToday ? "Room free now" : "Meeting room", bg: "#e0f2fe", border: "#0284c7" },
              ...(isToday ? [{ label: "Room in use now", bg: "#ffe4e6", border: "#e11d48" }] : []),
              { label: "Not in use", bg: "repeating-linear-gradient(45deg,#f1f5f9 0 3px,#e2e8f0 3px 6px)", border: "#94a3b8" },
            ].map((k) => (
              <li key={k.label} className="flex items-center gap-2">
                <span className="h-3.5 w-5 shrink-0 rounded-[3px] border-[1.5px]" style={{ background: k.bg, borderColor: k.border }} aria-hidden />
                {k.label}
              </li>
            ))}
          </ul>
        </div>
        {startups.length > 0 && (
          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Startups on this floor</h3>
              {focusStartup && (
                <button type="button" onClick={() => setFocusStartup(null)} className="text-xs font-semibold text-primary hover:underline">
                  Show all
                </button>
              )}
            </div>
            <ul className="mt-2 flex max-h-96 flex-col gap-0.5 overflow-y-auto">
              {startups.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setFocusStartup(focusStartup === s.id ? null : s.id)}
                    aria-pressed={focusStartup === s.id}
                    className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted", focusStartup === s.id && "bg-primary-soft")}
                  >
                    <span className="size-3 shrink-0 rounded-sm" style={{ background: s.color }} aria-hidden />
                    <span className="flex-1 truncate">{s.name}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">{s.seats}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!isToday && (
          <p className="flex items-start gap-2 rounded-lg border-l-4 border-accent bg-accent-soft/60 p-3 text-xs text-accent-foreground">
            <CalendarClock className="mt-0.5 size-4 shrink-0" /> Showing allotments as on the chosen date. Room status is shown only for today.
          </p>
        )}
      </aside>
    </div>
  );
}
