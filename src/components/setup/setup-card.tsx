"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Rocket, X } from "lucide-react";
import { required, type SetupStep } from "@/lib/setup-steps";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress, stepStates } from "@/components/setup/setup-wizard";
import { setupKey, useSetupMarks } from "@/components/setup/use-setup-marks";

/**
 * Dashboard card: progress through the getting-started steps and the next few to do. Admins continue in the setup
 * guide; founders and members tick steps right here. Hidden once everything is done, or when dismissed.
 */
export function SetupCard({
  steps,
  auto,
  scope,
  userId,
  title,
  wizardHref,
}: {
  steps: SetupStep[];
  auto: Record<string, boolean>;
  scope: string;
  userId: string;
  title: string;
  wizardHref?: string;
}) {
  const { marks, ready, update } = useSetupMarks(setupKey(scope, userId));
  const state = useMemo(() => stepStates(steps, auto, marks), [steps, auto, marks]);
  const req = required(steps);
  const done = req.filter((s) => state[s.id] === "done").length;
  if (!ready || marks.hidden || done === req.length) return null;
  const next = steps.filter((s) => state[s.id] !== "done").slice(0, wizardHref ? 3 : 5);
  const tick = (id: string) => update((m) => ({ ...m, done: { ...m.done, [id]: true } }));

  return (
    <Card className="overflow-hidden">
      <div aria-hidden className="rainbow-bar h-1" />
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <span className="brand-gradient grid size-10 shrink-0 place-items-center rounded-lg text-white">
            <Rocket className="size-5" />
          </span>
          <div className="flex-1">
            <h2 className="font-bold">{title}</h2>
            <p className="text-sm text-muted-foreground">A few steps to get the most out of MiyeeSpace.</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Hide getting started" onClick={() => update((m) => ({ ...m, hidden: true }))}>
            <X />
          </Button>
        </div>
        <Progress done={done} total={req.length} />
        <ul className="flex flex-col divide-y rounded-lg border">
          {next.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              {state[s.id] === "done" ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : <Circle className="size-4 shrink-0 text-muted-foreground" />}
              <div className="min-w-0 flex-1">
                <div className={cn("font-medium", state[s.id] === "done" && "text-muted-foreground line-through")}>{s.title}</div>
                <div className="truncate text-xs text-muted-foreground">{s.why}</div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={wizardHref ? `${wizardHref}#${s.id}` : s.href} onClick={() => !wizardHref && s.manual && tick(s.id)}>
                  {wizardHref ? "Start" : "Go"}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
        {wizardHref && (
          <Button asChild className="w-fit">
            <Link href={wizardHref}>
              Continue setup <ArrowRight />
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
