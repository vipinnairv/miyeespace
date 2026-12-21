import { cn } from "@/lib/utils";

/** Text wordmark. Swap for the official IIMA Ventures logo in /public/brand. */
export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-white">
        IV
      </div>
      <div className="leading-tight">
        <div className="text-sm font-bold text-foreground">IIMA Ventures</div>
        <div className="text-[11px] text-muted-foreground">Spaces · CIIE Initiatives</div>
      </div>
    </div>
  );
}
