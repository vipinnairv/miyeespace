"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { addCreditTerm, deleteCreditTerm, setCreditTermActive } from "@/lib/actions/tenants";
import type { SaveState } from "@/lib/actions/startups";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type CreditTermRow = {
  id: string;
  kind: string;
  appliesTo: string;
  startMonth: string;
  endMonth: string;
  value: number;
  remarks: string | null;
  isActive: boolean;
};

const KIND_LABEL: Record<string, string> = { CREDIT: "Free credits", DISCOUNT_PCT: "Discount %", FLAT: "Flat discount" };
const APPLIES_LABEL: Record<string, string> = { USAGE: "Meeting rooms & charges", RENT: "Seat rent", ALL: "All invoices" };
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
const mon = (m: string) => new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}T00:00:00Z`));
const months = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1;

export function CreditTerms({
  startupId,
  rows,
  creditValue,
  defaultStart,
  defaultEnd,
}: {
  startupId: string;
  rows: CreditTermRow[];
  creditValue: number;
  defaultStart: string;
  defaultEnd: string;
}) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(addCreditTerm, { ok: null });
  const form = useRef<HTMLFormElement>(null);
  useToastResult(state, () => form.current?.reset());
  const [kind, setKind] = useState("CREDIT");
  const [value, setValue] = useState("");
  const [range, setRange] = useState({ start: defaultStart, end: defaultEnd });
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const n = range.start && range.end && range.end >= range.start ? months(`${range.start}-01`, `${range.end}-01`) : 0;
  const num = Number(value) || 0;

  const describe = (t: CreditTermRow) => {
    const span = months(t.startMonth, t.endMonth);
    if (t.kind === "CREDIT")
      return `${t.value} credits over ${span} month${span === 1 ? "" : "s"} (${(t.value / span).toFixed(2)} a month, worth ${inr(t.value * creditValue)})`;
    if (t.kind === "DISCOUNT_PCT") return `${t.value}% off ${APPLIES_LABEL[t.appliesTo]?.toLowerCase()}`;
    return `${inr(t.value)} off ${APPLIES_LABEL[t.appliesTo]?.toLowerCase()} each month`;
  };

  return (
    <div className="flex flex-col gap-4">
      {rows.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Term</TableHead>
              <TableHead>Months</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t) => (
              <TableRow key={t.id} className={t.isActive ? undefined : "opacity-60"}>
                <TableCell>
                  <div className="font-semibold">{KIND_LABEL[t.kind]}</div>
                  <div className="text-xs text-muted-foreground">
                    {describe(t)}
                    {t.remarks && ` · ${t.remarks}`}
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm">
                  {mon(t.startMonth)} – {mon(t.endMonth)}
                </TableCell>
                <TableCell>{t.isActive ? <Badge variant="success">On</Badge> : <Badge variant="muted">Off</Badge>}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => setCreditTermActive(t.id, !t.isActive))}>
                      {t.isActive ? "Switch off" : "Switch on"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      aria-label="Remove term"
                      onClick={() => confirm("Remove this term?") && run(() => deleteCreditTerm(t.id))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">
          No extra terms. The startup gets its usual monthly free credits and pays full rates.
        </p>
      )}

      <form ref={form} onSubmit={onSubmit} className="grid gap-3 rounded-md border bg-muted/30 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input type="hidden" name="startupId" value={startupId} />
        <Field id="ct-kind" label="Type" className="lg:col-span-2">
          <Select id="ct-kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="CREDIT">Free credits for a period</option>
            <option value="DISCOUNT_PCT">Discount %</option>
            <option value="FLAT">Flat discount (₹ a month)</option>
          </Select>
        </Field>
        <Field id="ct-applies" label="Applies to" className="lg:col-span-2">
          <Select id="ct-applies" name="appliesTo" disabled={kind === "CREDIT"} defaultValue="USAGE">
            <option value="USAGE">Meeting rooms & charges</option>
            <option value="RENT">Seat rent</option>
            <option value="ALL">All invoices</option>
          </Select>
        </Field>
        <Field id="ct-value" label={kind === "CREDIT" ? "Credits for the whole period" : kind === "DISCOUNT_PCT" ? "Discount %" : "₹ off each month"} className="lg:col-span-2">
          <Input id="ct-value" name="value" type="number" min={0.01} step="0.01" max={kind === "DISCOUNT_PCT" ? 100 : undefined} required value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
        <Field id="ct-start" label="From month" className="lg:col-span-2">
          <Input id="ct-start" name="startMonth" type="month" required value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })} />
        </Field>
        <Field id="ct-end" label="To month" className="lg:col-span-2">
          <Input id="ct-end" name="endMonth" type="month" required value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })} />
        </Field>
        <Field id="ct-remarks" label="Remarks" className="lg:col-span-2">
          <Input id="ct-remarks" name="remarks" maxLength={300} placeholder="e.g. Cohort benefit" />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-6">
          <p className="text-xs text-muted-foreground">
            {kind === "CREDIT" && num > 0 && n > 0
              ? `${num} credits over ${n} month${n === 1 ? "" : "s"} = ${(num / n).toFixed(2)} extra credits each month, worth ${inr(num * creditValue)} in all.`
              : kind === "DISCOUNT_PCT"
                ? "Taken off each month's invoice it applies to, as a discount line."
                : kind === "FLAT"
                  ? "Taken off each month's invoice it applies to, up to the invoice amount."
                  : "Credits are added to the monthly free credits, spread evenly over the months."}
          </p>
          <Button type="submit" disabled={pending}>
            <Plus /> {pending ? "Adding…" : "Add term"}
          </Button>
        </div>
      </form>
    </div>
  );
}
