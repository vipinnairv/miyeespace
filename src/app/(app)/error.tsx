"use client";

import { ErrorMessage } from "@/components/layout/error-message";

/** Inside the app shell, so the menu stays usable when one page fails. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorMessage error={error} retry={retry} />;
}
