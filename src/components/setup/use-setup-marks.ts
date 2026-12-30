"use client";

import { useCallback, useEffect, useState } from "react";

type Marks = { done: Record<string, boolean>; skipped: Record<string, boolean>; hidden: boolean };
const EMPTY: Marks = { done: {}, skipped: {}, hidden: false };

/** Ticks for steps the app can't check by itself, skips and "hide", kept in this browser. */
export function useSetupMarks(key: string) {
  const [marks, setMarks] = useState<Marks>(EMPTY);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setMarks({ ...EMPTY, ...(JSON.parse(raw) as Partial<Marks>) });
    } catch {
      /* private mode or bad data: start fresh */
    }
    setReady(true);
  }, [key]);
  const update = useCallback(
    (fn: (m: Marks) => Marks) =>
      setMarks((m) => {
        const next = fn(m);
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      }),
    [key],
  );
  return { marks, ready, update };
}

export const setupKey = (scope: string, userId: string) => `miyeespace:setup:${scope}:${userId}`;
