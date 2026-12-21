"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, formatDate } from "@/lib/utils";

export function DateNav({ basePath, date, min, max }: { basePath: string; date: string; min: string; max: string }) {
  const router = useRouter();
  const prev = addDays(date, -1);
  const next = addDays(date, 1);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="icon" asChild={prev >= min} disabled={prev < min} aria-label="Previous day">
        {prev >= min ? (
          <Link href={`${basePath}?date=${prev}`} scroll={false}>
            <ChevronLeft />
          </Link>
        ) : (
          <ChevronLeft />
        )}
      </Button>
      <Input
        type="date"
        aria-label="Booking date"
        className="w-40"
        value={date}
        min={min}
        max={max}
        onChange={(e) => e.target.value && router.push(`${basePath}?date=${e.target.value}`, { scroll: false })}
      />
      <Button variant="outline" size="icon" asChild={next <= max} disabled={next > max} aria-label="Next day">
        {next <= max ? (
          <Link href={`${basePath}?date=${next}`} scroll={false}>
            <ChevronRight />
          </Link>
        ) : (
          <ChevronRight />
        )}
      </Button>
      <span className="ml-1 text-sm font-semibold">{formatDate(`${date}T12:00:00+05:30`)}</span>
    </div>
  );
}
