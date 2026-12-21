"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { saveStartup, type SaveState } from "@/lib/actions/startups";
import { TIER_LABEL } from "@/lib/domain";
import type { Enums, Tables } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

type Props = {
  startup?: Tables<"startups">;
  cabins: { id: string; name: string; capacity: number }[]; // long-term spaces free for this startup
  tierDefaults: Record<Enums<"incubation_tier">, number>;
};

export function StartupForm({ startup, cabins, tierDefaults }: Props) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveStartup, { ok: null });
  const [tier, setTier] = useState<Enums<"incubation_tier">>(startup?.tier ?? "DRAWING_BOARD");

  useEffect(() => {
    if (state.ok === true) toast.success(state.message);
    else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {startup && <input type="hidden" name="id" value={startup.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="name">Startup name</Label>
          <Input id="name" name="name" required defaultValue={startup?.name} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tier">Incubation tier</Label>
          <Select id="tier" name="tier" value={tier} onChange={(e) => setTier(e.target.value as typeof tier)}>
            {(Object.keys(TIER_LABEL) as (keyof typeof TIER_LABEL)[]).map((t) => (
              <option key={t} value={t}>
                {TIER_LABEL[t]} ({tierDefaults[t]} credits/month)
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="monthlyCredits">Monthly free credits</Label>
          <Input
            id="monthlyCredits"
            name="monthlyCredits"
            type="number"
            min={0}
            step="0.5"
            placeholder={`Tier default: ${tierDefaults[tier]}`}
            defaultValue={startup && Number(startup.monthly_credits) !== tierDefaults[startup.tier] ? startup.monthly_credits : ""}
          />
          <span className="text-xs text-muted-foreground">Leave blank to use the tier default.</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="contractStart">Contract start</Label>
          <Input id="contractStart" name="contractStart" type="date" required defaultValue={startup?.contract_start} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="contractEnd">Contract end</Label>
          <Input id="contractEnd" name="contractEnd" type="date" required defaultValue={startup?.contract_end} />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="cabinAssigned">Allocated workspace</Label>
          <Select id="cabinAssigned" name="cabinAssigned" defaultValue={startup?.cabin_assigned ?? ""}>
            <option value="">None</option>
            {cabins.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.capacity} seats
              </option>
            ))}
          </Select>
          <span className="text-xs text-muted-foreground">Workstations, cubicles and cabins not allocated to another startup.</span>
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : startup ? "Save changes" : "Create startup"}
        </Button>
      </div>
    </form>
  );
}
