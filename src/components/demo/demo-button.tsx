"use client";

import { useFormStatus } from "react-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Submit button for a "Try the demo" form; the first visit of the day builds the demo, so it can take a few seconds. */
export function DemoButton({ label, variant = "default", className }: { label: string; variant?: "default" | "accent" | "outline"; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} className={className} disabled={pending} aria-busy={pending}>
      {pending ? <><Loader2 className="animate-spin" /> Opening the demo…</> : <>{label} <ArrowRight /></>}
    </Button>
  );
}
