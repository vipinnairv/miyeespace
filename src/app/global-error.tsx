"use client";

import "./globals.css";
import { ErrorMessage } from "@/components/layout/error-message";

/** Replaces the root layout when that itself fails, so it brings its own <html> and styles. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>This page didn&apos;t load · MiyeeSpace</title>
        <ErrorMessage error={error} retry={retry} />
      </body>
    </html>
  );
}
