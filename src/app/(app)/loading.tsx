import { Loader2 } from "lucide-react";

/** Shown at once while the next page loads on the server, so a click always gets a response. */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="mb-3 h-1 w-16 rounded-full bg-muted" />
      <div className="flex items-center gap-3">
        <div className="h-8 w-64 rounded-md bg-muted" />
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden />
      </div>
      <div className="mt-2 h-4 w-80 max-w-full rounded bg-muted" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-xl border bg-surface" />
        ))}
      </div>
      <div className="mt-6 h-72 rounded-xl border bg-surface" />
    </div>
  );
}
