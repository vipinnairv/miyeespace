import { cn, formatCredits } from "@/lib/utils";
import type { CreditSnapshot } from "@/lib/queries";

/** Compact free-credit meter. Bar turns amber below 20% and the label flags overage at zero. */
export function CreditMeter({ snapshot, className }: { snapshot: CreditSnapshot; className?: string }) {
  const { allocated, balance } = snapshot;
  const pct = allocated > 0 ? Math.max(0, Math.min(100, (balance / allocated) * 100)) : 0;
  const low = pct < 20;

  return (
    <div className={cn("flex min-w-44 flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-muted-foreground">Free credits this month</span>
        <span className="font-bold tabular-nums">
          {formatCredits(balance)}
          <span className="font-normal text-muted-foreground"> / {formatCredits(allocated)}</span>
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label="Free credits remaining"
        aria-valuemin={0}
        aria-valuemax={allocated}
        aria-valuenow={balance}
      >
        <div className={cn("h-full rounded-full", low ? "bg-accent" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
      {balance <= 0 && allocated > 0 && (
        <span className="text-[11px] font-semibold text-accent-foreground">New bookings are billed as overage</span>
      )}
    </div>
  );
}
