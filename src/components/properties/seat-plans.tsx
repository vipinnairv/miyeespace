"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { deleteSeatPlan, saveSeatPlan } from "@/lib/actions/properties";
import type { SaveState } from "@/lib/actions/startups";
import type { Tables } from "@/types/database.types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableCell, TableRow } from "@/components/ui/table";

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function AddSeatPlanForm({ propertyId }: { propertyId: string }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveSeatPlan, { ok: null });
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => formRef.current?.reset());
  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="propertyId" value={propertyId} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Plan name
        <Input name="name" required minLength={2} placeholder="e.g. Workstation, 6-seat cabin, North Star 22 seater" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Seats
        <Input name="seats" type="number" min={1} required defaultValue={1} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        ₹ per month
        <Input name="monthlyPrice" type="number" min={0} step="1" required placeholder="6000" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold" title="How many of these the building has, for occupancy reports">
        Units in building
        <Input name="unitsTotal" type="number" min={0} step="1" placeholder="e.g. 40" />
      </label>
      <Button type="submit" disabled={pending}>
        <Plus /> {pending ? "Adding…" : "Add plan"}
      </Button>
    </form>
  );
}

export function SeatPlanRow({ plan, allotted }: { plan: Tables<"seat_plans">; allotted: number }) {
  const [editing, setEditing] = useState(false);
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveSeatPlan, { ok: null });
  const [deleting, startDelete] = useTransition();
  useToastResult(state, () => setEditing(false));

  if (editing) {
    return (
      <TableRow>
        <TableCell colSpan={7}>
          <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto_auto] sm:items-center">
            <input type="hidden" name="id" value={plan.id} />
            <input type="hidden" name="propertyId" value={plan.property_id} />
            <Input name="name" aria-label="Plan name" required defaultValue={plan.name} />
            <Input name="seats" aria-label="Seats" type="number" min={1} required defaultValue={plan.seats} />
            <Input name="monthlyPrice" aria-label="Price per month" type="number" min={0} required defaultValue={plan.monthly_price} />
            <Input name="unitsTotal" aria-label="Units in building" type="number" min={0} placeholder="Units" defaultValue={plan.units_total ?? ""} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked={plan.is_active} className="size-4 accent-primary" /> Offered
            </label>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={pending}>Save</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          </form>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow>
      <TableCell className="font-semibold">{plan.name}</TableCell>
      <TableCell className="text-right tabular-nums">{plan.seats}</TableCell>
      <TableCell className="text-right tabular-nums">{inr(Number(plan.monthly_price))}</TableCell>
      <TableCell className="text-right tabular-nums">{allotted}</TableCell>
      <TableCell className="text-right tabular-nums">
        {plan.units_total == null ? (
          <span className="text-muted-foreground">Not set</span>
        ) : (
          <>
            {plan.units_total}
            <span className="block text-xs text-muted-foreground">
              {Math.max(plan.units_total - allotted, 0)} vacant
            </span>
          </>
        )}
      </TableCell>
      <TableCell>{plan.is_active ? <Badge variant="success">Offered</Badge> : <Badge variant="muted">Not offered</Badge>}</TableCell>
      <TableCell>
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit ${plan.name}`}>
            <Pencil />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={deleting}
            aria-label={`Remove ${plan.name}`}
            onClick={() => {
              if (!confirm(`Remove ${plan.name}?`)) return;
              startDelete(async () => {
                const r = await deleteSeatPlan(plan.id);
                if (r.ok) toast.success(r.message);
                else toast.error(r.message);
              });
            }}
          >
            <Trash2 />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
