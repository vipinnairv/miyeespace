"use client";

import { useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { reviewJoinRequest } from "@/lib/actions/join";
import { TIER_LABEL } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

export function JoinReview({ id, defaultStart, defaultEnd }: { id: string; defaultStart: string; defaultEnd: string }) {
  // Toast from the submit itself: on success this request leaves the list and the form unmounts.
  const [pending, startTransition] = useTransition();
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(async () => {
      const result = await reviewJoinRequest({ ok: null }, formData);
      if (result.ok === true) toast.success(result.message);
      else if (result.ok === false) toast.error(result.message);
    });
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`tier-${id}`}>Tier</Label>
        <Select id={`tier-${id}`} name="tier" defaultValue="DRAWING_BOARD" className="w-44">
          {(Object.keys(TIER_LABEL) as (keyof typeof TIER_LABEL)[]).map((t) => (
            <option key={t} value={t}>
              {TIER_LABEL[t]}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`start-${id}`}>Contract start</Label>
        <Input id={`start-${id}`} name="contractStart" type="date" defaultValue={defaultStart} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`end-${id}`}>Contract end</Label>
        <Input id={`end-${id}`} name="contractEnd" type="date" defaultValue={defaultEnd} required />
      </div>
      <div className="flex gap-2">
        <Button type="submit" name="decision" value="approve" disabled={pending}>
          Approve
        </Button>
        <Button type="submit" name="decision" value="decline" variant="outline" disabled={pending}>
          Decline
        </Button>
      </div>
    </form>
  );
}
