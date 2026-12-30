"use client";

import { useState } from "react";
import { DraftingCompass, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PlanUpload } from "@/components/floors/plan-upload";
import { DxfImport } from "@/components/floors/dxf-import";
import type { ReviewSeat, ReviewUnit } from "@/components/floors/seat-review";

/** Two ways to make a floor plan: from a CAD drawing (DXF) or from an image. */
export function PlanSource({ floorId, hasPlan, seats, units }: { floorId: string; hasPlan: boolean; seats: ReviewSeat[]; units: ReviewUnit[] }) {
  const [tab, setTab] = useState<"dxf" | "image">("dxf");
  const tabs = [
    { id: "dxf", label: "From CAD drawing (DXF)", icon: DraftingCompass },
    { id: "image", label: "From image (PNG, JPG)", icon: ImageIcon },
  ] as const;
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Floor plan source" className="flex w-fit flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors",
              tab === t.id && "bg-card text-foreground shadow-sm",
            )}
          >
            <t.icon className="size-4" /> {t.label}
          </button>
        ))}
      </div>
      {tab === "dxf" ? <DxfImport floorId={floorId} seats={seats} units={units} /> : <PlanUpload floorId={floorId} hasPlan={hasPlan} />}
    </div>
  );
}
