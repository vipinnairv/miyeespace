import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addMonths, formatMonth, monthStartIST } from "@/lib/utils";

/** Previous / next month links; by default never goes past the current month. */
export function MonthNav({
  basePath,
  month,
  extra = {},
  monthsAhead = 0,
}: {
  basePath: string;
  month: string;
  /** Other query parameters to keep. */
  extra?: Record<string, string>;
  /** How many months past the current one may be shown. */
  monthsAhead?: number;
}) {
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const canNext = next <= addMonths(monthStartIST(), monthsAhead);
  const link = (m: string) => `${basePath}?${new URLSearchParams({ ...extra, month: m.slice(0, 7) })}`;
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" asChild aria-label="Previous month">
        <Link href={link(prev)}>
          <ChevronLeft />
        </Link>
      </Button>
      <span className="min-w-36 text-center font-semibold">{formatMonth(month)}</span>
      <Button variant="outline" size="icon" asChild={canNext} disabled={!canNext} aria-label="Next month">
        {canNext ? (
          <Link href={link(next)}>
            <ChevronRight />
          </Link>
        ) : (
          <ChevronRight />
        )}
      </Button>
    </div>
  );
}

/** "2027-01" → "2027-01-01"; anything else → current month. */
export function parseMonthParam(raw: string | undefined): string {
  return raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? `${raw}-01` : monthStartIST();
}
