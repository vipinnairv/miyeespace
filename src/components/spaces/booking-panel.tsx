"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Mic, Projector, Speaker } from "lucide-react";
import { createBooking, type BookingFormState } from "@/lib/actions/bookings";
import { DAY_END_HOUR, DAY_START_HOUR, SLOT_MINUTES } from "@/lib/domain";
import { cn, creditsLabel, formatCredits, formatMinutes, minutesToHHMM } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";

export type BusyRange = { start: number; end: number; pending: boolean }; // minutes from IST midnight

type Props = {
  space: {
    id: string;
    name: string;
    hourlyCreditCost: number;
    requiresApproval: boolean;
    creditValue: number; // ₹ per credit at this space's property
    externalHourlyRate: number | null;
    externalMinHours: number | null;
    outsidersAllowed: boolean;
  };
  /** Startups an admin or staff member can book for. */
  startups?: { id: string; name: string }[];
  date: string;
  busy: BusyRange[];
  nowMinutes: number | null; // set when `date` is today
  balance: number; // free credits left in the booking's month
  /** FOUNDER/MEMBER book on startup credits; ADMIN/STAFF book for the organisation (no credits); VIEW is read-only. */
  role: "FOUNDER" | "MEMBER" | "ADMIN" | "STAFF" | "VIEW";
};

const DAY_START = DAY_START_HOUR * 60;
const DAY_END = DAY_END_HOUR * 60;
const MAX_MINUTES = 12 * 60;
const SLOTS = Array.from({ length: (DAY_END - DAY_START) / SLOT_MINUTES }, (_, i) => DAY_START + i * SLOT_MINUTES);

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

export function BookingPanel({ space, startups = [], date, busy, nowMinutes, balance, role }: Props) {
  const canBook = role !== "VIEW";
  const orgSide = role === "ADMIN" || role === "STAFF";
  const [bookFor, setBookFor] = useState(orgSide ? "org" : "self");
  const external = bookFor === "external";
  const forStartup = orgSide && bookFor !== "org" && !external;
  const usesCredits = role === "FOUNDER" || role === "MEMBER";
  const [start, setStart] = useState<number | null>(null);
  const [duration, setDuration] = useState(60);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, onSubmit, pending] = useFormAction<BookingFormState>(createBooking, { ok: null });

  // Reset selection when the day changes.
  useEffect(() => setStart(null), [date]);

  useEffect(() => {
    if (state.ok === true) {
      toast.success(state.message);
      formRef.current?.reset();
      setStart(null);
    } else if (state.ok === false) {
      toast.error(state.message);
    }
  }, [state]);

  const slotState = (slot: number) => {
    const hit = busy.find((b) => slot < b.end && slot + SLOT_MINUTES > b.start);
    if (hit) return hit.pending ? "pending" : "busy";
    if (nowMinutes !== null && slot < nowMinutes) return "past";
    return "free";
  };

  // Longest stretch of free time from the chosen start.
  const maxDuration = useMemo(() => {
    if (start === null) return 0;
    const limit = Math.min(DAY_END, ...busy.filter((b) => b.start > start).map((b) => b.start));
    return Math.max(0, Math.min(limit - start, MAX_MINUTES));
  }, [start, busy]);

  const durationOptions = useMemo(
    () => Array.from({ length: maxDuration / SLOT_MINUTES }, (_, i) => (i + 1) * SLOT_MINUTES),
    [maxDuration],
  );
  const effectiveDuration = Math.min(duration, maxDuration || SLOT_MINUTES);

  const cost = start === null ? 0 : Math.round((effectiveDuration / 60) * space.hourlyCreditCost * 100) / 100;
  const covered = Math.min(cost, Math.max(balance, 0));
  const overage = Math.round((cost - covered) * 100) / 100;
  const memberBlocked = role === "MEMBER" && overage > 0;
  const hours = effectiveDuration / 60;
  const externalAmount = space.externalHourlyRate === null ? null : Math.round(hours * space.externalHourlyRate * 100) / 100;
  const externalBlocked =
    external && (space.externalHourlyRate === null || (space.externalMinHours !== null && start !== null && hours < space.externalMinHours));

  const inSelection = (slot: number) => start !== null && slot >= start && slot < start + effectiveDuration;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <Card>
        <CardHeader>
          <CardTitle>Availability</CardTitle>
          <CardDescription>
            {canBook ? "Pick a free start time, then choose how long you need." : "Read-only schedule for this day."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 xl:grid-cols-6" role="group" aria-label="Time slots">
            {SLOTS.map((slot) => {
              const s = slotState(slot);
              const selected = inSelection(slot);
              const clickable = canBook && s === "free";
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={!clickable}
                  aria-pressed={selected}
                  onClick={() => setStart(slot)}
                  className={cn(
                    "rounded-md border px-2 py-2 text-xs font-semibold tabular-nums transition-colors",
                    s === "free" && !selected && "bg-card hover:border-primary hover:bg-primary-soft",
                    s === "free" && !canBook && "cursor-default hover:border-border hover:bg-card",
                    selected && "border-primary bg-primary text-primary-foreground",
                    s === "busy" && "cursor-not-allowed border-transparent bg-muted text-muted-foreground line-through",
                    s === "pending" && "cursor-not-allowed border-accent/40 bg-accent-soft text-accent-foreground",
                    s === "past" && "cursor-not-allowed border-transparent bg-transparent text-muted-foreground/60",
                  )}
                >
                  {formatMinutes(slot)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <Legend className="border bg-card" label="Free" />
            <Legend className="bg-primary" label="Your selection" />
            <Legend className="bg-muted" label="Booked" />
            <Legend className="bg-accent-soft border border-accent/40" label="Held, awaiting approval" />
          </div>
        </CardContent>
      </Card>

      {canBook && (
        <Card className="h-fit lg:sticky lg:top-24">
          <CardHeader>
            <CardTitle>Your booking</CardTitle>
            <CardDescription>{space.name}</CardDescription>
          </CardHeader>
          <CardContent>
            <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
              <input type="hidden" name="spaceId" value={space.id} />
              <input type="hidden" name="date" value={date} />
              <input type="hidden" name="start" value={start === null ? "" : minutesToHHMM(start)} />

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Start</Label>
                  <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm tabular-nums">
                    {start === null ? <span className="text-muted-foreground">Pick a slot</span> : formatMinutes(start)}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="durationMinutes">Duration</Label>
                  <Select
                    id="durationMinutes"
                    name="durationMinutes"
                    value={effectiveDuration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    disabled={start === null}
                  >
                    {(durationOptions.length ? durationOptions : [SLOT_MINUTES]).map((d) => (
                      <option key={d} value={d}>
                        {d < 60 ? `${d} min` : `${d / 60} hr${d === 60 ? "" : "s"}`}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              {start !== null && (
                <p className="-mt-2 text-xs text-muted-foreground">
                  Until {formatMinutes(start + effectiveDuration)}
                </p>
              )}

              {orgSide && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="bookFor">Book for</Label>
                  <Select id="bookFor" name="bookFor" value={bookFor} onChange={(e) => setBookFor(e.target.value)}>
                    <option value="org">Our own team (no credits)</option>
                    {startups.length > 0 && (
                      <optgroup label="A startup (uses its credits)">
                        {startups.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {space.outsidersAllowed && <option value="external">An outside party (paid in ₹)</option>}
                  </Select>
                </div>
              )}
              {external && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="externalName">Outside party</Label>
                  <Input id="externalName" name="externalName" required minLength={2} maxLength={120} placeholder="Company or person" />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="purpose">Purpose</Label>
                <Textarea id="purpose" name="purpose" required minLength={3} maxLength={300} placeholder="e.g. Investor pitch with Seed partners" />
              </div>

              {space.requiresApproval && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-sm font-semibold">Setup needed</legend>
                  {[
                    { name: "av", label: "AV system", Icon: Speaker },
                    { name: "mic", label: "Microphones", Icon: Mic },
                    { name: "projector", label: "Projector", Icon: Projector },
                  ].map(({ name, label, Icon }) => (
                    <label key={name} className="flex items-center gap-2.5 text-sm">
                      <input type="checkbox" name={name} className="size-4 accent-primary" />
                      <Icon className="size-4 text-muted-foreground" /> {label}
                    </label>
                  ))}
                </fieldset>
              )}

              {usesCredits ? (
                <div className="flex flex-col gap-1.5 rounded-md bg-surface p-3 text-sm">
                  <Row label="Cost" value={`${creditsLabel(cost)} · ${inr(cost * space.creditValue)}`} strong />
                  <Row label="From free credits" value={formatCredits(covered)} />
                  {overage > 0 && (
                    <Row label="Beyond free credits (billed)" value={`${formatCredits(overage)} · ${inr(overage * space.creditValue)}`} accent />
                  )}
                  <Row label="Left after booking" value={formatCredits(Math.max(balance - covered, 0))} />
                </div>
              ) : external ? (
                <div className="flex flex-col gap-1.5 rounded-md bg-surface p-3 text-sm">
                  {externalAmount === null ? (
                    <p className="text-accent-foreground">This space has no outside rate yet. Set one in Space inventory.</p>
                  ) : (
                    <>
                      <Row label="Rate" value={`${inr(space.externalHourlyRate ?? 0)} / hour`} />
                      <Row label="Amount" value={start === null ? "—" : inr(externalAmount)} strong />
                      {space.externalMinHours !== null && (
                        <p className={cn("text-xs", start !== null && hours < space.externalMinHours ? "text-danger" : "text-muted-foreground")}>
                          Outside bookings are for at least {space.externalMinHours} hours.
                        </p>
                      )}
                    </>
                  )}
                </div>
              ) : forStartup ? (
                <div className="flex flex-col gap-1.5 rounded-md bg-surface p-3 text-sm">
                  <Row label="Cost" value={`${creditsLabel(cost)} · ${inr(cost * space.creditValue)}`} strong />
                  <p className="text-xs text-muted-foreground">
                    Taken from the startup&apos;s free credits first; anything beyond is billed at {inr(space.creditValue)} per credit.
                  </p>
                </div>
              ) : (
                <p className="rounded-md bg-surface p-3 text-sm text-muted-foreground">
                  Organisation booking: no startup credits are used (value {inr(cost * space.creditValue)}).
                </p>
              )}

              {memberBlocked && (
                <p className="flex gap-2 rounded-md bg-accent-soft p-3 text-xs text-accent-foreground" role="alert">
                  <AlertTriangle className="size-4 shrink-0" />
                  Not enough free credits. Ask your founder to make this booking, or choose a shorter slot.
                </p>
              )}
              {role === "FOUNDER" && overage > 0 && (
                <p className="flex gap-2 rounded-md bg-accent-soft p-3 text-xs text-accent-foreground">
                  <AlertTriangle className="size-4 shrink-0" />
                  {creditsLabel(overage)} beyond this month&apos;s free credits will be billed ({inr(overage * space.creditValue)}).
                </p>
              )}
              {space.requiresApproval && role !== "ADMIN" && (
                <p className="flex gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-4 shrink-0 text-primary" />
                  {usesCredits
                    ? "We hold the slot and credits while the facility team reviews. Rejected requests are fully refunded."
                    : "We hold the slot while the facility team reviews your request."}
                </p>
              )}

              <Button type="submit" size="lg" disabled={pending || start === null || memberBlocked || externalBlocked}>
                {pending ? "Booking…" : space.requiresApproval && role !== "ADMIN" ? "Request booking" : "Confirm booking"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-3 rounded-sm", className)} /> {label}
    </span>
  );
}

function Row({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("tabular-nums", strong && "font-bold", accent && "font-bold text-accent-foreground")}>{value}</span>
    </div>
  );
}
