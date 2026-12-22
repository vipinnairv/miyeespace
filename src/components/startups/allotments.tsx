"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarX2, Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { addAllotment, endAllotment } from "@/lib/actions/allotments";
import type { SaveState } from "@/lib/actions/startups";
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
};

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
const dmy = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}`;

export function Allotments({
  startupId,
  plans,
  rows,
  today,
  defaultStart,
}: {
  startupId: string;
  plans: PlanOption[];
  rows: AllotmentRow[];
  today: string;
  defaultStart: string;
}) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(addAllotment, { ok: null });
  const [planId, setPlanId] = useState("");
  const [busy, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => {
    formRef.current?.reset();
    setPlanId("");
  });
  const plan = plans.find((p) => p.id === planId);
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
              <TableRow key={r.id}>
                <TableCell>
                  <div className="font-semibold">{r.planName}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.propertyName} · from {dmy(r.startDate)}
                    {r.note && ` · ${r.note}`}
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.quantity}</TableCell>
                <TableCell className="text-right tabular-nums">{r.quantity * r.seats}</TableCell>
                <TableCell className="text-right tabular-nums">{inr(r.monthlyPrice)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{inr(r.monthlyPrice * r.quantity)}</TableCell>
                <TableCell>{status(r)}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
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
            <Select name="seatPlanId" required value={planId} onChange={(e) => setPlanId(e.target.value)}>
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
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Quantity
            <Input name="quantity" type="number" min={1} required defaultValue={1} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            ₹ / unit / month
            <Input name="monthlyPrice" type="number" min={0} step="1" placeholder={plan ? String(plan.monthlyPrice) : "Plan price"} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            From
            <Input name="startDate" type="date" required defaultValue={defaultStart} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Until (optional)
            <Input name="endDate" type="date" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-5">
            Note (optional)
            <Input name="note" maxLength={200} placeholder="e.g. Cabin C4, negotiated rate" />
          </label>
          <Button type="submit" disabled={pending}>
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
