"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/** Toast a form action's result once it arrives. */
export function useToastResult(state: { ok: boolean | null; message?: string }, onSuccess?: () => void) {
  useEffect(() => {
    if (state.ok === true) {
      toast.success(state.message);
      onSuccess?.();
    } else if (state.ok === false) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per result
  }, [state]);
}
