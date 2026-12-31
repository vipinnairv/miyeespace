"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown when a page fails to load. The reference matches the entry in the server log. */
export function ErrorMessage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : "";
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-16 text-center">
      <h1 className="text-xl font-bold">This page didn&apos;t load</h1>
      <p className="text-sm text-muted-foreground">
        It may be a brief connection problem. Try again, and if it keeps happening, tell your administrator.
      </p>
      <div className="flex gap-2">
        <Button onClick={() => retry()}>
          <RotateCw /> Try again
        </Button>
        <Button asChild variant="outline">
          {/* A full page load, so a broken page state is not carried over. */}
          <a href="/">Home page</a>
        </Button>
      </div>
      {digest && <p className="text-xs text-muted-foreground">Reference: {digest}</p>}
    </div>
  );
}
