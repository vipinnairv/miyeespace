"use client";

import { useState } from "react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { saveProperty } from "@/lib/actions/properties";
import type { SaveState } from "@/lib/actions/startups";
import { CREDIT_RULE_LABEL, formatBands, readBands, type CreditRule } from "@/lib/credit-rules";
import type { Tables } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";

const DEFAULT_BANDS = "2=4, 4=5, 6=6, 8=8, 10=10, more=15";

export function PropertyForm({ property }: { property?: Tables<"properties"> }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveProperty, { ok: null });
  const [rule, setRule] = useState<CreditRule>((property?.credit_rule as CreditRule) ?? "PER_SEAT");
  useToastResult(state);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {property && <input type="hidden" name="id" value={property.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Property name" hint="A building or campus, e.g. Main Building, Continuum Building.">
          <Input id="name" name="name" required minLength={2} defaultValue={property?.name} />
        </Field>
        <Field id="address" label="Address" hint="Shown on room cards and invoices.">
          <Input id="address" name="address" defaultValue={property?.address ?? ""} />
        </Field>
        <Field id="creditValue" label="Credit value (₹ per credit)" hint="One credit is one hour of a standard meeting room. Use beyond free credits is billed at this rate.">
          <Input id="creditValue" name="creditValue" type="number" min={0} step="1" required defaultValue={property?.credit_value ?? 500} />
        </Field>
        <Field id="creditRule" label="Monthly free credits">
          <Select id="creditRule" name="creditRule" value={rule} onChange={(e) => setRule(e.target.value as CreditRule)}>
            {(Object.keys(CREDIT_RULE_LABEL) as CreditRule[]).map((r) => (
              <option key={r} value={r}>
                {CREDIT_RULE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        {rule === "PER_SEAT" ? (
          <Field id="creditsPerSeat" label="Free hours per seat" hint="e.g. 2: a 22-seat startup gets 44 free hours a month.">
            <Input id="creditsPerSeat" name="creditsPerSeat" type="number" min={0} step="0.5" required defaultValue={property?.credits_per_seat ?? 2} />
          </Field>
        ) : (
          <Field
            id="bands"
            label="Free credits by team size"
            className="sm:col-span-2"
            hint={'"4=5" means up to 4 seats get 5 free credits; "more" covers everything above the last band.'}
          >
            <Input id="bands" name="bands" required defaultValue={property ? formatBands(readBands(property.credit_bands)) || DEFAULT_BANDS : DEFAULT_BANDS} />
          </Field>
        )}
      </div>
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={property?.is_active ?? true} className="size-4 accent-primary" />
        In use (untick to hide it from booking filters)
      </label>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : property ? "Save property" : "Add property"}
        </Button>
      </div>
    </form>
  );
}
