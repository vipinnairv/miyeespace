"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { addSeats, deleteSeats, deleteUnit, saveSeat, saveUnit } from "@/lib/actions/floors";
import type { SaveState } from "@/lib/actions/startups";
import { SEAT_KIND_LABEL, SEAT_KIND_SHORT, type SeatKind, byName } from "@/lib/floors";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type UnitItem = { id: string; name: string; color: string | null; description: string | null };
export type SeatItem = {
  id: string;
  unitId: string;
  name: string;
  kind: SeatKind;
  seatPlanId: string | null;
  spaceId: string | null;
  capacity: number;
  areaSqft: number | null;
  isActive: boolean;
  description: string | null;
  placed: boolean;
  occupant: string | null;
};
type Option = { id: string; name: string };

const KINDS = Object.keys(SEAT_KIND_LABEL) as SeatKind[];

function PlanSelect({ plans, defaultValue, name = "seatPlanId" }: { plans: Option[]; defaultValue?: string | null; name?: string }) {
  return (
    <Select name={name} defaultValue={defaultValue ?? ""} aria-label="Seat plan">
      <option value="">No seat plan (not rentable)</option>
      {plans.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </Select>
  );
}

function RoomSelect({ spaces, defaultValue }: { spaces: Option[]; defaultValue?: string | null }) {
  return (
    <Select name="spaceId" defaultValue={defaultValue ?? ""} aria-label="Bookable room">
      <option value="">Not linked to a bookable room</option>
      {spaces.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </Select>
  );
}

function SeatEditRow({ seat, units, plans, spaces, onDone }: { seat: SeatItem; units: UnitItem[]; plans: Option[]; spaces: Option[]; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveSeat, { ok: null });
  const [kind, setKind] = useState<SeatKind>(seat.kind);
  useToastResult(state, onDone);
  return (
    <TableRow className="bg-primary-soft/40 hover:bg-primary-soft/40">
      <TableCell colSpan={8}>
        <form onSubmit={onSubmit} className="grid gap-3 py-1 sm:grid-cols-4">
          <input type="hidden" name="id" value={seat.id} />
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Name
            <Input name="name" required maxLength={60} defaultValue={seat.name} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Type
            <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as SeatKind)}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {SEAT_KIND_LABEL[k]}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Seat plan (rent)
            <PlanSelect plans={plans} defaultValue={seat.seatPlanId} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Unit
            <Select name="unitId" defaultValue={seat.unitId}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            {kind === "ROOM" ? "Seats in room" : "People"}
            <Input name="capacity" type="number" min={0} max={500} defaultValue={seat.capacity} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Area (sq ft)
            <Input name="areaSqft" type="number" min={0} step="0.01" defaultValue={seat.areaSqft ?? ""} />
          </label>
          {kind === "ROOM" ? (
            <label className="flex flex-col gap-1 text-xs font-semibold">
              Bookable room
              <RoomSelect spaces={spaces} defaultValue={seat.spaceId} />
            </label>
          ) : (
            <input type="hidden" name="spaceId" value="" />
          )}
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="isActive" defaultChecked={seat.isActive} className="size-4 accent-primary" /> Active
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold sm:col-span-3">
            Description
            <Input name="description" maxLength={300} defaultValue={seat.description ?? ""} placeholder="e.g. Window side, 6 seater" />
          </label>
          <div className="flex items-end gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </form>
      </TableCell>
    </TableRow>
  );
}

function UnitHeader({ unit, floorId, count }: { unit: UnitItem; floorId: string; count: number }) {
  const [editing, setEditing] = useState(false);
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveUnit, { ok: null });
  const [busy, start] = useTransition();
  useToastResult(state, () => setEditing(false));
  if (editing) {
    return (
      <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-[1.2fr_auto_2fr_auto] sm:items-end">
        <input type="hidden" name="id" value={unit.id} />
        <input type="hidden" name="floorId" value={floorId} />
        <Input name="name" required maxLength={80} defaultValue={unit.name} aria-label="Unit name" />
        <input type="color" name="color" defaultValue={unit.color ?? "#6aabf1"} aria-label="Unit colour" className="h-9 w-12 cursor-pointer rounded-md border bg-card p-1" />
        <Input name="description" maxLength={300} defaultValue={unit.description ?? ""} placeholder="Description" aria-label="Description" />
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending}>Save</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <span className="size-3.5 shrink-0 rounded-sm ring-1 ring-black/10" style={{ background: unit.color ?? "var(--tone-blue)" }} aria-hidden />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">
          {unit.name} <span className="text-sm font-normal text-muted-foreground">· {count} seat{count === 1 ? "" : "s"}</span>
        </h3>
        {unit.description && <p className="text-xs text-muted-foreground">{unit.description}</p>}
      </div>
      <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit ${unit.name}`} title="Edit unit">
        <Pencil />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={busy}
        aria-label={`Remove ${unit.name}`}
        title="Remove unit"
        onClick={() => {
          if (!confirm(`Remove ${unit.name} and its ${count} seat${count === 1 ? "" : "s"}?`)) return;
          start(async () => {
            const r = await deleteUnit(unit.id);
            if (r.ok) toast.success(r.message);
            else toast.error(r.message);
          });
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}

export function SeatManager({
  floorId,
  units,
  seats,
  plans,
  spaces,
}: {
  floorId: string;
  units: UnitItem[];
  seats: SeatItem[];
  plans: Option[];
  spaces: Option[];
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, start] = useTransition();
  const planName = useMemo(() => new Map(plans.map((p) => [p.id, p.name])), [plans]);
  const roomName = useMemo(() => new Map(spaces.map((s) => [s.id, s.name])), [spaces]);
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-6">
      {selected.size > 0 && (
        <div className="sticky top-20 z-[5] flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary-soft px-4 py-2 text-sm shadow-sm">
          <span className="font-semibold text-primary">{selected.size} selected</span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => {
                if (!confirm(`Remove ${selected.size} seat${selected.size === 1 ? "" : "s"}?`)) return;
                start(async () => {
                  const r = await deleteSeats([...selected]);
                  if (r.ok) {
                    toast.success(r.message);
                    setSelected(new Set());
                  } else toast.error(r.message);
                });
              }}
            >
              <Trash2 /> Remove
            </Button>
          </div>
        </div>
      )}

      {units.length === 0 && <p className="text-sm text-muted-foreground">No units on this floor yet. Add one below, then add its seats.</p>}

      {units.map((unit) => {
        const list = seats.filter((s) => s.unitId === unit.id).sort((a, b) => byName(a.name, b.name));
        const allOn = list.length > 0 && list.every((s) => selected.has(s.id));
        return (
          <div key={unit.id} className="flex flex-col gap-2">
            <UnitHeader unit={unit} floorId={floorId} count={list.length} />
            {list.length > 0 && (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">
                        <input
                          type="checkbox"
                          aria-label={`Select all in ${unit.name}`}
                          className="size-4 accent-primary"
                          checked={allOn}
                          onChange={() =>
                            setSelected((prev) => {
                              const next = new Set(prev);
                              list.forEach((s) => (allOn ? next.delete(s.id) : next.add(s.id)));
                              return next;
                            })
                          }
                        />
                      </TableHead>
                      <TableHead>Seat</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Seat plan</TableHead>
                      <TableHead className="text-right">Cap.</TableHead>
                      <TableHead>Today</TableHead>
                      <TableHead>On plan</TableHead>
                      <TableHead className="w-0" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {list.map((s) =>
                      editing === s.id ? (
                        <SeatEditRow key={s.id} seat={s} units={units} plans={plans} spaces={spaces} onDone={() => setEditing(null)} />
                      ) : (
                        <TableRow key={s.id} className={s.isActive ? "" : "text-muted-foreground"}>
                          <TableCell>
                            <input type="checkbox" aria-label={`Select ${s.name}`} className="size-4 accent-primary" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                          </TableCell>
                          <TableCell className="font-semibold">
                            {s.name}
                            {s.description && <div className="text-xs font-normal text-muted-foreground">{s.description}</div>}
                          </TableCell>
                          <TableCell>{SEAT_KIND_SHORT[s.kind]}</TableCell>
                          <TableCell>
                            {s.kind === "ROOM" ? (
                              s.spaceId ? <span className="text-sm">Books as {roomName.get(s.spaceId)}</span> : <span className="text-muted-foreground">Shared</span>
                            ) : s.seatPlanId ? (
                              planName.get(s.seatPlanId)
                            ) : (
                              <span className="text-amber-700">Not set</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{s.capacity}</TableCell>
                          <TableCell>
                            {!s.isActive ? (
                              <Badge variant="muted">Inactive</Badge>
                            ) : s.kind === "ROOM" ? (
                              <Badge variant="outline">Shared</Badge>
                            ) : s.occupant ? (
                              <Badge variant="default" className="max-w-40 truncate" title={s.occupant}>{s.occupant}</Badge>
                            ) : (
                              <Badge variant="success">Vacant</Badge>
                            )}
                          </TableCell>
                          <TableCell>{s.placed ? <MapPin className="size-4 text-emerald-600" aria-label="Placed" /> : <span className="text-xs text-muted-foreground">No</span>}</TableCell>
                          <TableCell>
                            <Button size="sm" variant="ghost" onClick={() => setEditing(s.id)} aria-label={`Edit ${s.name}`}>
                              <Pencil />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ),
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AddUnitForm({ floorId }: { floorId: string }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveUnit, { ok: null });
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => formRef.current?.reset());
  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1.3fr_auto_2fr_auto] sm:items-end">
      <input type="hidden" name="floorId" value={floorId} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Unit name
        <Input name="name" required maxLength={80} placeholder="e.g. Workstations, Cabins, Meeting rooms" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Colour
        <input type="color" name="color" defaultValue="#6aabf1" className="h-9 w-14 cursor-pointer rounded-md border bg-card p-1" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Description (optional)
        <Input name="description" maxLength={300} placeholder="e.g. Open hall near reception" />
      </label>
      <Button type="submit" disabled={pending}>
        <Plus /> {pending ? "Adding…" : "Add unit"}
      </Button>
    </form>
  );
}

export function AddSeatsForm({ units, plans, spaces }: { units: UnitItem[]; plans: Option[]; spaces: Option[] }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(addSeats, { ok: null });
  const [kind, setKind] = useState<SeatKind>("DESK");
  const [prefix, setPrefix] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => {
    formRef.current?.reset();
    setPrefix("");
    setFrom("");
    setTo("");
  });
  if (!units.length) return <p className="text-sm text-muted-foreground">Add a unit first.</p>;

  const preview = (() => {
    if (!from) return prefix ? prefix : "";
    if (!/^\d+$/.test(from) || (to && !/^\d+$/.test(to))) return "";
    const a = Number(from);
    const b = Number(to || from);
    const n = (i: number) => `${prefix}${String(i).padStart(from.length, "0")}`;
    return b > a ? `${n(a)}, ${n(a + 1)} … ${n(b)} (${b - a + 1} seats)` : n(a);
  })();

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-6 sm:items-end">
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Unit
        <Select name="unitId" required defaultValue={units[0]?.id}>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Type
        <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as SeatKind)}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {SEAT_KIND_LABEL[k]}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        {kind === "ROOM" ? "Bookable room (optional)" : "Seat plan (rent)"}
        {kind === "ROOM" ? <RoomSelect spaces={spaces} /> : <PlanSelect plans={plans} />}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Name or prefix
        <Input name="prefix" maxLength={50} placeholder="e.g. DBW_ or Board Room" value={prefix} onChange={(e) => setPrefix(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        From no.
        <Input name="from" inputMode="numeric" maxLength={6} placeholder="01" value={from} onChange={(e) => setFrom(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        To no.
        <Input name="to" inputMode="numeric" maxLength={6} placeholder="20" value={to} onChange={(e) => setTo(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {kind === "ROOM" ? "Seats in room" : "People each"}
        <Input name="capacity" type="number" min={0} max={500} defaultValue={kind === "CABIN" ? 4 : kind === "ROOM" ? 6 : 1} key={kind} />
      </label>
      <Button type="submit" disabled={pending}>
        <Plus /> {pending ? "Adding…" : "Add"}
      </Button>
      <p className="text-xs text-muted-foreground sm:col-span-6">
        {preview ? (
          <>
            Will add: <span className="font-semibold text-foreground">{preview}</span>
          </>
        ) : (
          "Give one name (e.g. Board Room), or a prefix with a number range to add many at once (DBW_ from 01 to 20)."
        )}
      </p>
    </form>
  );
}

