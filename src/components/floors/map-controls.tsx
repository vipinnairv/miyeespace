"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

type FloorOption = { id: string; name: string; buildingName: string; propertyName: string };

export function MapControls({ floors, floorId, date, today }: { floors: FloorOption[]; floorId: string; date: string; today: string }) {
  const router = useRouter();
  const go = (f: string, d: string) => router.push(`/floor-map?floor=${f}${d === today ? "" : `&date=${d}`}`);
  const groups = floors.reduce<Record<string, FloorOption[]>>((acc, f) => {
    const key = floors.some((o) => o.propertyName !== f.propertyName) ? `${f.propertyName} · ${f.buildingName}` : f.buildingName;
    (acc[key] ??= []).push(f);
    return acc;
  }, {});
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex min-w-56 flex-col gap-1 text-xs font-semibold text-muted-foreground">
        Floor
        <Select value={floorId} onChange={(e) => go(e.target.value, date)} className="font-semibold text-foreground">
          {Object.entries(groups).map(([g, list]) => (
            <optgroup key={g} label={g}>
              {(list ?? []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.buildingName} · {f.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </label>
      <div className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
        <span>Date</span>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" onClick={() => go(floorId, addDays(date, -1))} aria-label="Previous day">
            <ChevronLeft />
          </Button>
          <Input type="date" value={date} onChange={(e) => e.target.value && go(floorId, e.target.value)} className="w-40" aria-label="Date" />
          <Button size="icon" variant="outline" onClick={() => go(floorId, addDays(date, 1))} aria-label="Next day">
            <ChevronRight />
          </Button>
          {date !== today && (
            <Button variant="ghost" onClick={() => go(floorId, today)}>
              Today
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
