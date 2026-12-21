"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect } from "react";
import { toast } from "sonner";
import { setOverageRate } from "@/lib/actions/billing";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function RateForm({ month, current }: { month: string; current: number | null }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(setOverageRate, { ok: null });
  useEffect(() => {
    if (state.ok === true) toast.success(state.message);
    else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rateMonth">Starting from</Label>
        <Input id="rateMonth" name="month" type="month" required defaultValue={month.slice(0, 7)} className="w-44" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="inrPerCredit">₹ per overage credit</Label>
        <Input
          id="inrPerCredit"
          name="inrPerCredit"
          type="number"
          min={0}
          step="0.01"
          required
          defaultValue={current ?? ""}
          className="w-40"
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save rate"}
      </Button>
    </form>
  );
}
