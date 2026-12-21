import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addMonths, formatMonth, monthStartIST } from "@/lib/utils";

/** Previous / next month links; never goes past the current month. */
export function MonthNav({ basePath, month }: { basePath: string; month: string }) {
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const canNext = next <= monthStartIST();
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" asChild aria-label="Previous month">
        <Link href={`${basePath}?month=${prev.slice(0, 7)}`}>
          <ChevronLeft />
        </Link>
      </Button>
      <span className="min-w-36 text-center font-semibold">{formatMonth(month)}</span>
      <Button variant="outline" size="icon" asChild={canNext} disabled={!canNext} aria-label="Next month">
        {canNext ? (
          <Link href={`${basePath}?month=${next.slice(0, 7)}`}>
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
