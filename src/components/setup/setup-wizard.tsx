"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Circle, Copy, ExternalLink, PartyPopper, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { required, type SetupStep } from "@/lib/setup-steps";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { setupKey, useSetupMarks } from "@/components/setup/use-setup-marks";

export type StepState = "done" | "skipped" | "todo";

export function stepStates(steps: SetupStep[], auto: Record<string, boolean>, marks: { done: Record<string, boolean>; skipped: Record<string, boolean> }) {
  return Object.fromEntries(
    steps.map((s) => [s.id, (auto[s.id] ?? marks.done[s.id]) ? "done" : marks.skipped[s.id] ? "skipped" : "todo"] as const),
  ) as Record<string, StepState>;
}

/** Step-by-step setup: a list of steps on the left, the current one on the right. Steps tick themselves as data appears. */
export function SetupWizard({
  steps,
  auto,
  scope,
  userId,
  signInLink,
}: {
  steps: SetupStep[];
  auto: Record<string, boolean>;
  scope: string;
  userId: string;
  signInLink?: string;
}) {
  const { marks, ready, update } = useSetupMarks(setupKey(scope, userId));
  const state = useMemo(() => stepStates(steps, auto, marks), [steps, auto, marks]);
  const firstOpen = steps.findIndex((s) => state[s.id] === "todo");
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!ready || moved) return;
    // A link from the dashboard card can name the step: /admin/setup#rooms
    const fromHash = steps.findIndex((s) => s.id === window.location.hash.slice(1));
    setIndex(fromHash >= 0 ? fromHash : firstOpen < 0 ? 0 : firstOpen);
  }, [ready, moved, firstOpen, steps]);
  useEffect(() => {
    const onHash = () => {
      const i = steps.findIndex((s) => s.id === window.location.hash.slice(1));
      if (i >= 0) {
        setMoved(true);
        setIndex(i);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [steps]);

  const go = (i: number) => {
    setMoved(true);
    setIndex(Math.max(0, Math.min(steps.length - 1, i)));
  };
  const step = steps[index]!;
  const req = required(steps);
  const doneCount = req.filter((s) => state[s.id] === "done").length;
  const allDone = doneCount === req.length;
  const s = state[step.id];

  const markDone = () => {
    update((m) => ({ ...m, done: { ...m.done, [step.id]: true }, skipped: { ...m.skipped, [step.id]: false } }));
    go(index + 1);
  };
  const skip = () => {
    update((m) => ({ ...m, skipped: { ...m.skipped, [step.id]: true } }));
    go(index + 1);
  };
  const undo = () => update((m) => ({ ...m, done: { ...m.done, [step.id]: false }, skipped: { ...m.skipped, [step.id]: false } }));

  return (
    <div className="flex flex-col gap-4">
      <Progress done={doneCount} total={req.length} />
      {allDone && (
        <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success-soft p-4 text-sm text-success">
          <PartyPopper className="size-5 shrink-0" />
          <span>
            <b>Setup complete.</b> You can come back here any time from <b>Setup guide</b> in the menu.
          </span>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <Card>
          <CardContent className="p-2">
            <ol aria-label="Setup steps" className="flex flex-col">
              {steps.map((st, i) => {
                const v = state[st.id];
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={i === index ? "step" : undefined}
                      className={cn(
                        "flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
                        i === index && "bg-primary-soft font-semibold text-primary",
                      )}
                    >
                      {v === "done" ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Done" />
                      ) : v === "skipped" ? (
                        <SkipForward className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Skipped" />
                      ) : (
                        <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="To do" />
                      )}
                      <span className={cn("flex-1", v === "done" && i !== index && "text-muted-foreground")}>
                        {i + 1}. {st.title}
                        {st.optional && <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-5 p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Step {index + 1} of {steps.length}
              {s === "done" && <Badge variant="success">Done</Badge>}
              {s === "skipped" && <Badge variant="muted">Skipped</Badge>}
              {step.optional && <Badge variant="muted">Optional</Badge>}
            </div>
            <div>
              <h2 className="text-xl font-bold">{step.title}</h2>
              <p className="mt-1 text-muted-foreground">{step.why}</p>
            </div>
            <ol className="flex flex-col gap-2">
              {step.how.map((h, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>
                  <span className="pt-0.5">{h}</span>
                </li>
              ))}
            </ol>
            {step.id === "share" && signInLink && <CopyLink link={signInLink} />}
            {!step.manual && s !== "done" && (
              <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                This step ticks itself once it&apos;s done. Come back here afterwards.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button asChild>
                <Link href={step.href}>
                  {step.linkLabel} <ExternalLink />
                </Link>
              </Button>
              {step.manual && s !== "done" && (
                <Button variant="outline" onClick={markDone}>
                  <Check /> Mark as done
                </Button>
              )}
              {!step.manual && s === "todo" && (
                <Button variant="ghost" onClick={skip}>
                  <SkipForward /> Skip for now
                </Button>
              )}
              {s !== "todo" && !auto[step.id] && (
                <Button variant="ghost" onClick={undo}>
                  Undo
                </Button>
              )}
              <div className="ml-auto flex gap-2">
                <Button variant="outline" size="icon" aria-label="Previous step" disabled={index === 0} onClick={() => go(index - 1)}>
                  <ArrowLeft />
                </Button>
                <Button variant="outline" disabled={index === steps.length - 1} onClick={() => go(index + 1)}>
                  Next <ArrowRight />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function Progress({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div className="brand-gradient h-full rounded-full transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-sm font-semibold whitespace-nowrap">
        {done} of {total} done
      </span>
    </div>
  );
}

function CopyLink({ link }: { link: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-3">
      <code className="flex-1 truncate text-sm">{link}</code>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          navigator.clipboard.writeText(link).then(
            () => toast.success("Sign-in link copied."),
            () => toast.error("Couldn't copy. Select the link and copy it."),
          )
        }
      >
        <Copy /> Copy link
      </Button>
    </div>
  );
}
