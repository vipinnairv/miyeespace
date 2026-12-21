"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { reviewBooking } from "@/lib/actions/bookings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ReviewActions({ bookingId }: { bookingId: string }) {
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  const run = (approve: boolean) =>
    startTransition(async () => {
      const res = await reviewBooking(bookingId, approve, note);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Input
        aria-label="Note to the startup (optional)"
        placeholder="Note to the startup (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="sm:max-w-xs"
        disabled={pending}
      />
      <div className="flex gap-2">
        <Button onClick={() => run(true)} disabled={pending}>
          <Check /> Approve
        </Button>
        <Button variant="outline" onClick={() => run(false)} disabled={pending} className="text-danger">
          <X /> Reject
        </Button>
      </div>
    </div>
  );
}
