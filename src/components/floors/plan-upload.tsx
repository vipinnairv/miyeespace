"use client";

import { useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { uploadFloorPlan } from "@/lib/actions/floors";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";

/** Upload a floor plan image; its pixel size is read in the browser and saved with it. */
export function PlanUpload({ floorId, hasPlan }: { floorId: string; hasPlan: boolean }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(uploadFloorPlan, { ok: null });
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [fileName, setFileName] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => {
    formRef.current?.reset();
    setFileName("");
    setSize(null);
  });

  return (
    <div className="flex flex-col gap-3">
      <form ref={formRef} onSubmit={onSubmit} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="floorId" value={floorId} />
        <input type="hidden" name="width" value={size?.w ?? ""} />
        <input type="hidden" name="height" value={size?.h ?? ""} />
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/50 bg-primary-soft/50 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary-soft">
          <ImageUp className="size-4" />
          {fileName || (hasPlan ? "Choose a new plan image" : "Choose plan image")}
          <input
            type="file"
            name="plan"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setFileName(f?.name ?? "");
              if (!f) return;
              const url = URL.createObjectURL(f);
              const img = new Image();
              img.onload = () => {
                setSize({ w: img.naturalWidth, h: img.naturalHeight });
                URL.revokeObjectURL(url);
              };
              img.src = url;
            }}
          />
        </label>
        <Button type="submit" disabled={pending || !fileName}>
          {pending ? "Uploading…" : "Upload"}
        </Button>
        {hasPlan && (
          <Button
            type="submit"
            name="remove"
            value="1"
            variant="ghost"
            disabled={pending}
            onClick={(e) => {
              if (!confirm("Remove the floor plan image? Seat positions are kept.")) e.preventDefault();
            }}
          >
            <Trash2 /> Remove plan
          </Button>
        )}
      </form>
      <p className="text-xs text-muted-foreground">
        PNG, JPG or WEBP, up to 5 MB. From AutoCAD: <span className="font-semibold">Plot → PNG</span> or{" "}
        <span className="font-semibold">Export → image</span>; from a PDF plan, save the page as PNG. Only have a DWG and no CAD software? Free
        converters (AutoCAD&apos;s own DWG TrueView, or an online CAD-to-JPG converter) can make the image; check you&apos;re allowed to upload the
        drawing to them. A wide image (2000–4000 px) keeps seat labels sharp.
      </p>
    </div>
  );
}
