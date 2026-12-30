"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { saveEscalation } from "@/lib/actions/tenants";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function EscalationForm({
  allotmentId,
  pct,
  start,
  every,
  defaultStart,
  onDone,
}: {
  allotmentId: string;
  pct: number;
  start: string | null;
  every: number;
  defaultStart: string;
  onDone: () => void;
}) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveEscalation, { ok: null });
  useToastResult(state, onDone);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3 rounded-md bg-muted/40 p-3">
      <input type="hidden" name="allotmentId" value={allotmentId} />
      <div className="flex flex-col gap-1">
        <Label htmlFor={`esc-pct-${allotmentId}`}>Escalation %</Label>
        <Input id={`esc-pct-${allotmentId}`} name="escalationPct" type="number" min={0} max={100} step="0.01" defaultValue={pct || ""} placeholder="e.g. 5" className="w-28" />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`esc-start-${allotmentId}`}>From</Label>
        <Input id={`esc-start-${allotmentId}`} name="escalationStart" type="date" defaultValue={start ?? defaultStart} className="w-40" />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`esc-every-${allotmentId}`}>Then every (months)</Label>
        <Input id={`esc-every-${allotmentId}`} name="escalationEvery" type="number" min={0} max={120} step={1} defaultValue={every} className="w-28" />
      </div>
      <p className="max-w-64 text-xs text-muted-foreground">0 months = one-time rise. Set % to 0 to remove. Applies to invoices from that month.</p>
      <div className="ml-auto flex gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save escalation"}
        </Button>
      </div>
    </form>
  );
}
