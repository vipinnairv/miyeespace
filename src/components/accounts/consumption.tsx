"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Ban, Check, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { addConsumption, deleteConsumption, pushBookingsToConsumption, setConsumptionChargeable } from "@/lib/actions/accounts";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";

function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>, question?: string) => {
    if (question && !confirm(question)) return;
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  };
  return [pending, run] as const;
}

export function PushBookingsButton({ month }: { month: string }) {
  const [pending, run] = useRun();
  return (
    <Button disabled={pending} onClick={() => run(() => pushBookingsToConsumption(month))}>
      <RefreshCw /> {pending ? "Pushing…" : "Push bookings to consumption"}
    </Button>
  );
}

export const REVENUE_HEADS = ["Meeting Room Bookings", "Event Space", "Conference Hall", "Printing", "Parking", "Electricity", "Other charges"];

export function AddChargeForm({ month, startups }: { month: string; startups: { id: string; name: string }[] }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(addConsumption, { ok: null });
  const form = useRef<HTMLFormElement>(null);
  useToastResult(state, () => form.current?.reset());
  return (
    <form ref={form} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <Field id="c-startup" label="Startup" className="lg:col-span-2">
        <Select id="c-startup" name="startupId" required defaultValue="">
          <option value="">Choose…</option>
          {startups.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="c-month" label="Month">
        <Input id="c-month" name="month" type="month" required defaultValue={month} />
      </Field>
      <Field id="c-head" label="Revenue head" className="lg:col-span-3">
        <Input id="c-head" name="revenueHead" list="revenue-heads" maxLength={80} defaultValue="Other charges" />
        <datalist id="revenue-heads">
          {REVENUE_HEADS.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>
      </Field>
      <Field id="c-desc" label="Description" className="lg:col-span-3">
        <Input id="c-desc" name="description" required maxLength={300} placeholder="e.g. Demo day hall, 12 Dec, full day" />
      </Field>
      <Field id="c-qty" label="Quantity">
        <Input id="c-qty" name="quantity" type="number" min={0} step="0.01" defaultValue={1} />
      </Field>
      <Field id="c-price" label="Price (₹)">
        <Input id="c-price" name="unitPrice" type="number" min={0} step="0.01" required />
      </Field>
      <div className="flex items-end justify-end">
        <Button type="submit" disabled={pending}>
          <Plus /> {pending ? "Adding…" : "Add charge"}
        </Button>
      </div>
    </form>
  );
}

export function ConsumptionRowActions({ id, chargeable, source, locked }: { id: string; chargeable: boolean; source: string; locked: boolean }) {
  const [pending, run] = useRun();
  if (locked) return null;
  return (
    <div className="flex justify-end gap-1">
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        title={chargeable ? "Don't charge this" : "Charge this"}
        aria-label={chargeable ? "Mark not chargeable" : "Mark chargeable"}
        onClick={() => run(() => setConsumptionChargeable(id, !chargeable))}
      >
        {chargeable ? <Ban /> : <Check />}
      </Button>
      {source !== "BOOKING" && (
        <Button size="sm" variant="ghost" disabled={pending} aria-label="Remove charge" onClick={() => run(() => deleteConsumption(id), "Remove this charge?")}>
          <Trash2 />
        </Button>
      )}
    </div>
  );
}
