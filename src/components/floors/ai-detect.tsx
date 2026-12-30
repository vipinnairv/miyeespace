"use client";

import { useState, useTransition } from "react";
import { useImageAspect } from "@/hooks/use-image-aspect";
import { seatLabelFont } from "@/lib/floors";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkles, X } from "lucide-react";
import { detectSeatsWithAI, type AiFound } from "@/lib/actions/floor-ai";
import { Button } from "@/components/ui/button";
import { REVIEW_COLORS, reviewBoxes, SeatReviewPanel, useSeatReview, type ReviewSeat, type ReviewUnit } from "@/components/floors/seat-review";

/** Find desks, cabins and rooms on the plan image with AI, review, then save. */
export function AiDetect({ floorId, planUrl, seats, units }: { floorId: string; planUrl: string; seats: ReviewSeat[]; units: ReviewUnit[] }) {
  const router = useRouter();
  const [found, setFound] = useState<AiFound[] | null>(null);
  const { aspect, imgProps } = useImageAspect();
  const [finding, startFind] = useTransition();
  const [saving, startSave] = useTransition();
  const review = useSeatReview(found ?? [], seats, units);

  const find = () =>
    startFind(async () => {
      const r = await detectSeatsWithAI(floorId);
      if (!r.ok) return void toast.error(r.message);
      setFound(r.found);
      toast.success(r.message);
    });

  const save = () =>
    startSave(async () => {
      try {
        const notes = await review.commit(floorId);
        toast.success(`${notes.join(". ") || "Nothing to save"}. Fine-tune anything in Place seats on plan.`);
        setFound(null);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save the seats.");
      }
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={find} disabled={finding || saving}>
          <Sparkles /> {finding ? "Reading the plan… (up to a minute)" : found ? "Find again" : "Find seats with AI"}
        </Button>
        {found && (
          <Button type="button" variant="ghost" onClick={() => setFound(null)}>
            <X /> Discard
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        AI looks at the plan image and marks each desk, cabin and meeting room with the label written on it. It can miss or misread things on a busy
        drawing: check the boxes, untick anything wrong, and adjust later in <b>Place seats on plan</b>.
      </p>
      {found && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="relative overflow-hidden rounded-lg border bg-white" style={{ containerType: "inline-size" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded plan of any size */}
            <img src={planUrl} alt="Plan with the seats the AI found" className="block w-full" {...imgProps} />
            {reviewBoxes(review).map((o, i) => (
              <span
                key={i}
                title={o.text}
                className="absolute flex items-center justify-center overflow-hidden border-[1.5px] font-semibold leading-none whitespace-nowrap"
                style={{
                  left: `${o.box.x}%`,
                  top: `${o.box.y}%`,
                  width: `${o.box.w}%`,
                  height: `${o.box.h}%`,
                  background: REVIEW_COLORS[o.tone].fill,
                  borderColor: REVIEW_COLORS[o.tone].stroke,
                  color: REVIEW_COLORS[o.tone].stroke,
                  fontSize: seatLabelFont(o.text, o.box.w, o.box.h, aspect),
                }}
              >
                {o.text}
              </span>
            ))}
          </div>
          <div className="flex flex-col gap-4 text-sm">
            <SeatReviewPanel review={review} units={units} />
            <Button onClick={save} disabled={saving || !(review.newCount || review.placedCount)}>
              {saving ? "Saving…" : "Save these seats"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
