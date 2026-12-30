"use client";

import { Fragment, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarX2, Check, Plus, Trash2, TrendingUp } from "lucide-react";
import { EscalationForm } from "@/components/startups/escalation-form";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { addAllotment, endAllotment } from "@/lib/actions/allotments";
import type { SaveState } from "@/lib/actions/startups";
import { byName, rangesOverlap } from "@/lib/floors";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type PlanOption = { id: string; name: string; seats: number; monthlyPrice: number; propertyName: string };
export type AllotmentRow = {
  id: string;
  planName: string;
  propertyName: string;
  seats: number;
  quantity: number;
  monthlyPrice: number;
  startDate: string;
  endDate: string | null;
  note: string | null;
  seatNames: string[];
  escalationPct: number;
  escalationStart: string | null;
  escalationEvery: number;
};
export type SeatOption = { id: string; name: string; planId: string; place: string; sort: string; held: { from: string; to: string | null }[] };

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
const nextYear = (d: string) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`;
const dmy = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}`;

export function Allotments({
  startupId,
  plans,
  rows,
  today,
  defaultStart,
  seats = [],
}: {
  startupId: string;
  plans: PlanOption[];
  rows: AllotmentRow[];
  today: string;
  defaultStart: string;
  seats?: SeatOption[];
}) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(addAllotment, { ok: null });
  const [escalating, setEscalating] = useState<string | null>(null);
  const [planId, setPlanId] = useState("");
  const [start, setStart] = useState(defaultStart);
  const [end, setEnd] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [countOnly, setCountOnly] = useState(false);
  const [busy, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => {
    formRef.current?.reset();
    setPlanId("");
    setPicked(new Set());
    setStart(defaultStart);
    setEnd("");
  });
  const plan = plans.find((p) => p.id === planId);
  const planSeats = seats.filter((st) => st.planId === planId).sort((a, b) => byName(a.sort, b.sort) || byName(a.name, b.name));
  const pickSeats = planSeats.length > 0 && !countOnly;
  const free = (st: SeatOption) => !!start && !st.held.some((h) => rangesOverlap(h.from, h.to, start, end || null));
  const seatGroups = planSeats.reduce<Record<string, SeatOption[]>>((acc, st) => {
    (acc[st.place] ??= []).push(st);
    return acc;
  }, {});
  const togglePick = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const byProperty = plans.reduce<Record<string, PlanOption[]>>((acc, p) => {
    (acc[p.propertyName] ??= []).push(p);
    return acc;
  }, {});

  const act = (id: string, endDate: string | null, question: string) => {
    if (!confirm(question)) return;
    startTransition(async () => {
      const r = await endAllotment(id, endDate);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  };

  const status = (r: AllotmentRow) =>
    r.startDate > today ? (
      <Badge variant="default">From {dmy(r.startDate)}</Badge>
    ) : r.endDate && r.endDate < today ? (
      <Badge variant="muted">Ended {dmy(r.endDate)}</Badge>
    ) : (
      <Badge variant="success">{r.endDate ? `Until ${dmy(r.endDate)}` : "Active"}</Badge>
    );

  return (
    <div className="flex flex-col gap-4">
      {rows.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plan</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Seats</TableHead>
              <TableHead className="text-right">₹ / unit</TableHead>
              <TableHead className="text-right">Monthly rent</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <Fragment key={r.id}>
              <TableRow>
                <TableCell>
                  <div className="font-semibold">{r.planName}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.propertyName} · from {dmy(r.startDate)}
                    {r.note && ` · ${r.note}`}
                  </div>
                  {r.escalationPct > 0 && r.escalationStart && (
                    <div className="text-xs font-semibold text-accent-foreground">
                      +{r.escalationPct}% from {dmy(r.escalationStart)}
                      {r.escalationEvery > 0 ? `, then every ${r.escalationEvery} months` : ""}
                    </div>
                  )}
                  {r.seatNames.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {r.seatNames.map((n) => (
                        <span key={n} className="rounded bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                          {n}
                        </span>
                      ))}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.quantity}</TableCell>
                <TableCell className="text-right tabular-nums">{r.quantity * r.seats}</TableCell>
                <TableCell className="text-right tabular-nums">{inr(r.monthlyPrice)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{inr(r.monthlyPrice * r.quantity)}</TableCell>
                <TableCell>{status(r)}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Rent escalation"
                      aria-label={`Escalation for ${r.planName}`}
                      onClick={() => setEscalating(escalating === r.id ? null : r.id)}
                    >
                      <TrendingUp />
                    </Button>
                    {(!r.endDate || r.endDate >= today) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        title="End this allotment"
                        aria-label={`End ${r.planName}`}
                        onClick={() => {
                          const d = prompt("Last day of this allotment (YYYY-MM-DD):", today);
                          if (d) act(r.id, d.trim(), `End ${r.planName} on ${d.trim()}?`);
                        }}
                      >
                        <CalendarX2 />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      title="Remove (entered by mistake)"
                      aria-label={`Remove ${r.planName}`}
                      onClick={() => act(r.id, null, `Remove ${r.planName}? Use this only for a mistake; end it instead if the startup moved out.`)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              {escalating === r.id && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <EscalationForm
                      allotmentId={r.id}
                      pct={r.escalationPct}
                      start={r.escalationStart}
                      every={r.escalationEvery}
                      defaultStart={nextYear(r.startDate)}
                      onDone={() => setEscalating(null)}
                    />
                  </TableCell>
                </TableRow>
              )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">No seats allotted yet.</p>
      )}

      {plans.length > 0 ? (
        <form ref={formRef} onSubmit={onSubmit} className="grid gap-3 border-t pt-4 sm:grid-cols-6 sm:items-end">
          <input type="hidden" name="startupId" value={startupId} />
          <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
            Seat plan
            <Select name="seatPlanId" required value={planId} onChange={(e) => {
                setPlanId(e.target.value);
                setPicked(new Set());
              }}>
              <option value="" disabled>
                Choose a plan
              </option>
              {Object.entries(byProperty).map(([property, list]) => (
                <optgroup key={property} label={property}>
                  {(list ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.seats} seat{p.seats === 1 ? "" : "s"} · {inr(p.monthlyPrice)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </label>
          {pickSeats ? (
            <div className="flex flex-col gap-1.5 text-sm font-semibold">
              Quantity
              <div className="flex h-9 items-center rounded-md border bg-muted/50 px-3 tabular-nums">{picked.size} picked</div>
              <input type="hidden" name="quantity" value={Math.max(picked.size, 1)} />
              {[...picked].map((id) => (
                <input key={id} type="hidden" name="seatIds" value={id} />
              ))}
            </div>
          ) : (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Quantity
              <Input name="quantity" type="number" min={1} required defaultValue={1} />
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            ₹ / unit / month
            <Input name="monthlyPrice" type="number" min={0} step="1" placeholder={plan ? String(plan.monthlyPrice) : "Plan price"} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            From
            <Input name="startDate" type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Until (optional)
            <Input name="endDate" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          {planSeats.length > 0 && (
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3 sm:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">
                  {pickSeats ? "Pick the seats" : "Seats not picked"}{" "}
                  <span className="font-normal text-muted-foreground">
                    · {planSeats.filter(free).length} of {planSeats.length} free for these dates
                  </span>
                </span>
                <div className="flex gap-2">
                  {pickSeats && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const next = planSeats.find((st) => free(st) && !picked.has(st.id));
                        if (next) togglePick(next.id);
                      }}
                    >
                      <Plus /> Next free seat
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="ghost" onClick={() => { setCountOnly(!countOnly); setPicked(new Set()); }}>
                    {countOnly ? "Pick seats instead" : "Enter a number instead"}
                  </Button>
                </div>
              </div>
              {pickSeats &&
                Object.entries(seatGroups).map(([place, list]) => (
                  <div key={place} className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{place}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(list ?? []).map((st) => {
                        const ok = free(st);
                        const on = picked.has(st.id);
                        return (
                          <button
                            key={st.id}
                            type="button"
                            disabled={!ok && !on}
                            onClick={() => togglePick(st.id)}
                            aria-pressed={on}
                            title={ok ? "Free for these dates" : "Allotted to another startup for these dates"}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md border-[1.5px] px-2 py-1 text-xs font-semibold transition-colors",
                              on
                                ? "border-primary bg-primary text-primary-foreground"
                                : ok
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                  : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through",
                            )}
                          >
                            {on && <Check className="size-3" />}
                            {st.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-5">
            Note (optional)
            <Input name="note" maxLength={200} placeholder="e.g. Cabin C4, negotiated rate" />
          </label>
          <Button type="submit" disabled={pending || (pickSeats && picked.size === 0)}>
            <Plus /> {pending ? "Adding…" : "Allot"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          Add seat plans under Properties &amp; pricing first.
        </p>
      )}
    </div>
  );
}
