"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp, Layers } from "lucide-react";
import { uploadFloorPlan } from "@/lib/actions/floors";
import { DxfError, extentOf, parseDxf, renderDrawing, SEAT_LABEL, seatBoxes, seatKey, type Drawing, type RenderStyle } from "@/lib/dxf";
import { Button } from "@/components/ui/button";
import { REVIEW_COLORS, reviewBoxes, SeatReviewPanel, useSeatReview, type Found, type ReviewSeat, type ReviewUnit } from "@/components/floors/seat-review";

const HIDE_BY_DEFAULT = /defpoint|dim|anno|hatch|grid|title|border|viewport|xref|ref$|notes?$/i;
const MAX_SIDE = 3200;
const MAX_BYTES = 60 * 1024 * 1024;

/** Build the floor plan from a DXF: draw it, then place existing seats and create new ones from its labels. */
export function DxfImport({ floorId, seats, units }: { floorId: string; seats: ReviewSeat[]; units: ReviewUnit[] }) {
  const router = useRouter();
  const [fileName, setFileName] = useState("");
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [reading, setReading] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showText, setShowText] = useState(true);
  const [renderStyle, setRenderStyle] = useState<RenderStyle>("clean");
  const [pending, start] = useTransition();
  const preview = useRef<HTMLCanvasElement>(null);

  const visible = useMemo(() => (layer: string) => !hidden.has(layer), [hidden]);
  const ext = useMemo(() => (drawing ? extentOf(drawing, visible) : null), [drawing, visible]);

  // Seat labels: existing seat names, or labels that look like seat numbers
  const { found, seatLabels } = useMemo(() => {
    if (!drawing || !ext) return { found: [] as Found[], seatLabels: new Set<unknown>() };
    const names = new Set(seats.map((x) => seatKey(x.name)));
    const seen = new Set<string>();
    const cand = drawing.labels.filter((l) => {
      if (!visible(l.layer)) return false;
      const k = seatKey(l.text);
      if (!k || seen.has(k) || !(names.has(k) || SEAT_LABEL.test(l.text))) return false;
      seen.add(k);
      return true;
    });
    return {
      found: seatBoxes(drawing, cand, ext, visible).map((sp) => ({ text: sp.label.text, box: sp.box })),
      seatLabels: new Set<unknown>(drawing.labels.filter((l) => visible(l.layer) && (names.has(seatKey(l.text)) || SEAT_LABEL.test(l.text)))),
    };
  }, [drawing, ext, seats, visible]);
  const review = useSeatReview(found, seats, units);
  const withoutSeatLabels = useMemo(() => (drawing ? { ...drawing, labels: drawing.labels.filter((l) => !seatLabels.has(l)) } : null), [drawing, seatLabels]);

  // Preview
  useEffect(() => {
    const c = preview.current;
    if (!c || !withoutSeatLabels || !ext) return;
    const w = c.parentElement?.clientWidth ?? 800;
    const ratio = (ext.maxY - ext.minY) / (ext.maxX - ext.minX);
    const h = Math.round(w * ratio);
    const dpr = window.devicePixelRatio || 1;
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.height = `${h}px`;
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);
    renderDrawing(ctx, withoutSeatLabels, ext, w, h, visible, { text: showText, style: renderStyle });
    for (const o of reviewBoxes(review)) {
      const c = REVIEW_COLORS[o.tone];
      ctx.fillStyle = c.fill;
      ctx.strokeStyle = c.stroke;
      ctx.lineWidth = 1.5;
      const r = [(o.box.x / 100) * w, (o.box.y / 100) * h, (o.box.w / 100) * w, (o.box.h / 100) * h] as const;
      ctx.fillRect(...r);
      ctx.strokeRect(...r);
    }
  }, [withoutSeatLabels, ext, visible, showText, renderStyle, review]);

  async function read(file: File) {
    setFileName(file.name);
    setDrawing(null);
    if (!/\.dxf$/i.test(file.name)) {
      toast.error("Choose a .dxf file. In AutoCAD: Save As → AutoCAD DXF. For .dwg files, save a DXF copy first.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("The drawing is larger than 60 MB. Remove extra layouts or xrefs, or save only the floor, then try again.");
      return;
    }
    setReading(true);
    try {
      const text = await file.text();
      await new Promise((r) => setTimeout(r, 0));
      const d = parseDxf(text);
      setHidden(new Set(d.layers.filter((l) => l.off || HIDE_BY_DEFAULT.test(l.name)).map((l) => l.name)));
      setDrawing(d);
    } catch (e) {
      toast.error(e instanceof DxfError ? e.message : "Couldn't read this drawing. Save it again as DXF (ASCII) and try once more.");
    } finally {
      setReading(false);
    }
  }

  function save() {
    if (!withoutSeatLabels || !ext) return;
    start(async () => {
      // 1. The plan image at a sharp size
      const ratio = (ext.maxY - ext.minY) / (ext.maxX - ext.minX);
      const w = ratio > 1 ? Math.round(MAX_SIDE / ratio) : MAX_SIDE;
      const h = ratio > 1 ? MAX_SIDE : Math.round(MAX_SIDE * ratio);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      renderDrawing(canvas.getContext("2d")!, withoutSeatLabels, ext, w, h, visible, { text: showText, style: renderStyle });
      let blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (blob && blob.size > 5 * 1024 * 1024) blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
      if (!blob) {
        toast.error("Couldn't draw the plan in this browser.");
        return;
      }
      const fd = new FormData();
      fd.set("floorId", floorId);
      fd.set("width", String(w));
      fd.set("height", String(h));
      fd.set("plan", new File([blob], blob.type === "image/png" ? "plan.png" : "plan.jpg", { type: blob.type }));
      const up = await uploadFloorPlan({ ok: null }, fd);
      if (!up.ok) {
        toast.error("message" in up ? up.message : "Couldn't save the plan.");
        return;
      }
      const notes = ["Floor plan drawn from the DXF"];
      try {
        notes.push(...(await review.commit(floorId)));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save the seats.");
        router.refresh();
        return;
      }
      toast.success(`${notes.join(". ")}. Fine-tune anything in Place seats on plan.`);
      setDrawing(null);
      setFileName("");
      router.refresh();
    });
  }


  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-primary/50 bg-primary-soft/50 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary-soft">
          <FileUp className="size-4" />
          {reading ? "Reading drawing…" : fileName || "Choose DXF drawing"}
          <input
            type="file"
            accept=".dxf"
            aria-label="DXF drawing"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void read(f);
              e.target.value = "";
            }}
          />
        </label>
        <a href="/samples/sample-floor.dxf" download className="text-sm font-medium text-primary hover:underline">
          Sample DXF
        </a>
      </div>
      <p className="text-xs text-muted-foreground">
        From AutoCAD: <span className="font-semibold">Save As → AutoCAD DXF</span> (any version, ASCII). The drawing is read in your browser; only
        the finished plan image is saved. Labels such as <span className="font-mono">WS_01</span>, <span className="font-mono">CAB-03</span> or{" "}
        <span className="font-mono">MR 1</span> (text or block attributes) become seats, placed in the desk, cabin or room outline around them.
      </p>

      {drawing && ext && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="overflow-hidden rounded-lg border bg-white">
            <canvas ref={preview} className="block w-full" aria-label="Preview of the plan from the drawing" />
          </div>
          <div className="flex flex-col gap-4 text-sm">
            <section>
              <h4 className="mb-2 flex items-center gap-1.5 font-semibold">
                <Layers className="size-4" /> Layers
              </h4>
              <p className="mb-2 text-xs text-muted-foreground">Untick dimensions, hatching or notes you don&apos;t want on the plan.</p>
              <div className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-md border p-2">
                {drawing.layers.map((l) => (
                  <label key={l.name} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!hidden.has(l.name)}
                      onChange={(e) =>
                        setHidden((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.delete(l.name);
                          else next.add(l.name);
                          return next;
                        })
                      }
                    />
                    <span className="truncate">{l.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{l.count}</span>
                  </label>
                ))}
              </div>
              <label className="mt-2 flex items-center gap-2">
                <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} /> Show room names and other text
              </label>
              <label className="mt-1 flex items-center gap-2">
                <input type="checkbox" checked={renderStyle === "colour"} onChange={(e) => setRenderStyle(e.target.checked ? "colour" : "clean")} /> Keep the
                drawing&apos;s colours
              </label>
            </section>

            <SeatReviewPanel review={review} units={units} />

            <Button onClick={save} disabled={pending}>
              {pending ? "Saving…" : review.newCount || review.placedCount ? "Use this plan and seats" : "Use this plan"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Replaces this floor&apos;s plan image. Seats can be moved, resized or added later in <b>Place seats on plan</b>; upload a new drawing any time.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
