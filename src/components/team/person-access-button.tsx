"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setPersonActive } from "@/lib/actions/team";
import { Button } from "@/components/ui/button";

export function PersonAccessButton({ userId, active }: { userId: string; active: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={active ? "ghost" : "outline"}
      size="sm"
      disabled={pending}
      className={active ? "text-danger" : undefined}
      onClick={() =>
        startTransition(async () => {
          const res = await setPersonActive(userId, !active);
          if (res.ok) toast.success(res.message);
          else toast.error(res.message);
        })
      }
    >
      {pending ? "Saving…" : active ? "Turn off access" : "Restore access"}
    </Button>
  );
}
