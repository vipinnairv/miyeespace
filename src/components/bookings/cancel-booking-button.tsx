"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cancelBooking } from "@/lib/actions/bookings";
import { Button } from "@/components/ui/button";

export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        Cancel
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="destructive"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await cancelBooking(bookingId);
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            setConfirming(false);
          })
        }
      >
        {pending ? "Cancelling…" : "Confirm"}
      </Button>
      <Button variant="ghost" size="sm" disabled={pending} onClick={() => setConfirming(false)}>
        Keep
      </Button>
    </div>
  );
}
