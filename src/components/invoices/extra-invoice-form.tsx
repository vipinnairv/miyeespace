"use client";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { createManualInvoice, createNote } from "@/lib/actions/accounts";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Line = { key: number; description: string; quantity: string; rate: string };
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

function LineItems({ lines, setLines }: { lines: Line[]; setLines: (l: Line[]) => void }) {
  const update = (key: number, patch: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const net = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.rate) || 0), 0);
  return (
    <div className="flex flex-col gap-2 sm:col-span-full">
      <div className="hidden grid-cols-[1fr_6rem_8rem_7rem_2.5rem] gap-2 text-xs font-semibold text-muted-foreground sm:grid">
        <span>Description</span>
        <span>Qty</span>
        <span>Rate (₹, before GST)</span>
        <span className="text-right">Amount</span>
      </div>
      {lines.map((l, i) => (
        <div key={l.key} className="grid grid-cols-[1fr_5rem] gap-2 sm:grid-cols-[1fr_6rem_8rem_7rem_2.5rem] sm:items-center">
          <Input name="lineDescription" aria-label={`Line ${i + 1} description`} maxLength={300} value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} className="col-span-2 sm:col-span-1" />
          <Input name="lineQuantity" aria-label={`Line ${i + 1} quantity`} type="number" min={0} step="0.01" value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value })} />
          <Input name="lineRate" aria-label={`Line ${i + 1} rate`} type="number" min={0} step="0.01" value={l.rate} onChange={(e) => update(l.key, { rate: e.target.value })} />
          <span className="text-right text-sm tabular-nums">{inr((Number(l.quantity) || 0) * (Number(l.rate) || 0))}</span>
          <Button type="button" size="sm" variant="ghost" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>
            <X />
          </Button>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <Button type="button" size="sm" variant="outline" disabled={lines.length >= 20} onClick={() => setLines([...lines, { key: Date.now(), description: "", quantity: "1", rate: "" }])}>
          <Plus /> Add line
        </Button>
        <span className="text-sm">
          Net <strong className="tabular-nums">{inr(net)}</strong> <span className="text-muted-foreground">+ GST as per settings</span>
        </span>
      </div>
    </div>
  );
}

const blank = (): Line[] => [{ key: 1, description: "", quantity: "1", rate: "" }];

export type IssuedOption = { id: string; label: string; startupName: string; total: number; room: number };

export function ExtraInvoiceForm({
  startups,
  issued,
  month,
  today,
  initialRef,
}: {
  startups: { id: string; name: string }[];
  issued: IssuedOption[];
  month: string;
  today: string;
  initialRef?: string;
}) {
  const [mode, setMode] = useState<"MANUAL" | "CREDIT_NOTE" | "DEBIT_NOTE">(initialRef ? "CREDIT_NOTE" : "MANUAL");
  const [lines, setLines] = useState<Line[]>(blank);
  const [refId, setRefId] = useState(initialRef ?? "");
  const manual = useFormAction<SaveState>(createManualInvoice, { ok: null });
  const note = useFormAction<SaveState>(createNote, { ok: null });
  const [, onSubmit, pending] = mode === "MANUAL" ? manual : note;
  const form = useRef<HTMLFormElement>(null);
  const reset = () => {
    form.current?.reset();
    setLines(blank());
  };
  useToastResult(manual[0], reset);
  useToastResult(note[0], reset);
  const ref = issued.find((i) => i.id === refId);

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="inline-flex w-fit rounded-md border p-0.5 text-sm">
        {(
          [
            ["MANUAL", "Manual invoice"],
            ["CREDIT_NOTE", "Credit note"],
            ["DEBIT_NOTE", "Debit note"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={mode === k}
            onClick={() => setMode(k)}
            className={cn("rounded px-3 py-1.5 font-semibold", mode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {mode === "MANUAL"
          ? "A one-off invoice for anything not in rent or consumption (event fees, fit-out, penalties). Saved as a draft; issue it from the list below."
          : mode === "CREDIT_NOTE"
            ? "Reduces what the startup owes on an issued invoice (wrong charge, discount given later). It gets its own number from the credit note series."
            : "Adds to an issued invoice (charge missed, rate revision). It gets its own number from the debit note series."}
      </p>
      <form ref={form} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3">
        {mode === "MANUAL" ? (
          <>
            <Field id="m-startup" label="Startup">
              <Select id="m-startup" name="startupId" required defaultValue="">
                <option value="">Choose…</option>
                {startups.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="m-month" label="Service month">
              <Input id="m-month" name="month" type="month" required defaultValue={month} />
            </Field>
            <Field id="m-date" label="Invoice date">
              <Input id="m-date" name="invoiceDate" type="date" required defaultValue={today} />
            </Field>
            <Field id="m-notes" label="Note on the invoice (optional)" className="sm:col-span-3">
              <Input id="m-notes" name="notes" maxLength={500} />
            </Field>
          </>
        ) : (
          <>
            <input type="hidden" name="type" value={mode} />
            <Field id="n-ref" label="Against invoice" className="sm:col-span-2" hint={ref && mode === "CREDIT_NOTE" ? `Up to ${inr(ref.room)} can still be credited.` : undefined}>
              <Select id="n-ref" name="refInvoiceId" required value={refId} onChange={(e) => setRefId(e.target.value)}>
                <option value="">Choose an issued invoice…</option>
                {issued.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.label} · {i.startupName} · {inr(i.total)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="n-date" label="Note date">
              <Input id="n-date" name="noteDate" type="date" required defaultValue={today} />
            </Field>
            <Field id="n-reason" label="Reason (prints on the note)" className="sm:col-span-3">
              <Input id="n-reason" name="reason" required maxLength={300} placeholder={mode === "CREDIT_NOTE" ? "e.g. Meeting room booking cancelled by facility" : "e.g. Rate revision from 1 Nov"} />
            </Field>
          </>
        )}
        <LineItems lines={lines} setLines={setLines} />
        <div className="flex justify-end sm:col-span-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : mode === "MANUAL" ? "Save draft invoice" : `Save draft ${mode === "CREDIT_NOTE" ? "credit" : "debit"} note`}
          </Button>
        </div>
      </form>
    </div>
  );
}
