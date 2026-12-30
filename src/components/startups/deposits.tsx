"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Plus, Trash2, Undo2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { addDepositEntry, deleteDepositEntry, setDepositReceived } from "@/lib/actions/tenants";
import type { SaveState } from "@/lib/actions/startups";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type DepositRow = {
  id: string;
  kind: string;
  dueDate: string;
  amount: number;
  received: boolean;
  receivedDate: string | null;
  description: string | null;
};

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
const dmy = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}`;

export function Deposits({
  startupId,
  agreed,
  rows,
  today,
  defaultDue,
}: {
  startupId: string;
  agreed: number | null;
  rows: DepositRow[];
  today: string;
  defaultDue: string;
}) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(addDepositEntry, { ok: null });
  const form = useRef<HTMLFormElement>(null);
  useToastResult(state, () => form.current?.reset());
  const [received, setReceived] = useState(false);
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const sum = (kind: string, onlyReceived: boolean) =>
    rows.filter((r) => r.kind === kind && (!onlyReceived || r.received)).reduce((s, r) => s + r.amount, 0);
  const collected = sum("COLLECT", true);
  const refunded = sum("REFUND", true);
  const scheduled = sum("COLLECT", false);
  const held = collected - refunded;
  const remainingToSchedule = Math.max((agreed ?? 0) - scheduled, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Agreed", agreed === null ? "Not set" : inr(agreed)],
          ["Collected", inr(collected)],
          ["Refunded", inr(refunded)],
          ["Held now", inr(held)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border px-4 py-3">
            <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</div>
            <div className="text-lg font-bold tabular-nums">{value}</div>
          </div>
        ))}
      </div>

      {rows.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Due</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap">{dmy(r.dueDate)}</TableCell>
                <TableCell>{r.kind === "REFUND" ? "Refund" : "Collection"}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{inr(r.amount)}</TableCell>
                <TableCell>
                  {r.received ? (
                    <Badge variant="success">
                      {r.kind === "REFUND" ? "Paid" : "Received"} {r.receivedDate && dmy(r.receivedDate)}
                    </Badge>
                  ) : r.dueDate < today ? (
                    <Badge variant="danger">Overdue</Badge>
                  ) : (
                    <Badge variant="muted">Pending</Badge>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{r.description}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {r.received ? (
                      <Button size="sm" variant="ghost" disabled={busy} title="Mark not received" onClick={() => run(() => setDepositReceived(r.id, null))}>
                        <Undo2 />
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          const d = prompt(r.kind === "REFUND" ? "Paid on (YYYY-MM-DD):" : "Received on (YYYY-MM-DD):", today);
                          if (d) run(() => setDepositReceived(r.id, d.trim()));
                        }}
                      >
                        <Check /> {r.kind === "REFUND" ? "Paid" : "Received"}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      aria-label="Remove"
                      onClick={() => confirm("Remove this entry?") && run(() => deleteDepositEntry(r.id))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <form ref={form} onSubmit={onSubmit} className="grid gap-3 rounded-md border bg-muted/30 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input type="hidden" name="startupId" value={startupId} />
        <Field id="dep-kind" label="Type">
          <Select id="dep-kind" name="kind" defaultValue="COLLECT">
            <option value="COLLECT">Collection</option>
            <option value="REFUND">Refund</option>
          </Select>
        </Field>
        <Field id="dep-due" label="Due on">
          <Input id="dep-due" name="dueDate" type="date" required defaultValue={defaultDue} />
        </Field>
        <Field id="dep-amount" label="Amount (₹)">
          <Input id="dep-amount" name="amount" type="number" min={0.01} step="0.01" required defaultValue={remainingToSchedule || ""} />
        </Field>
        <Field id="dep-desc" label="Description" className="lg:col-span-3">
          <Input id="dep-desc" name="description" maxLength={300} placeholder="e.g. 1 month's rent, cheque no." />
        </Field>
        <label className="flex items-center gap-2.5 text-sm lg:col-span-2">
          <input type="checkbox" name="received" checked={received} onChange={(e) => setReceived(e.target.checked)} className="size-4 accent-primary" />
          <span className="font-semibold">Already received / paid</span>
        </label>
        {received && (
          <Field id="dep-received" label="On">
            <Input id="dep-received" name="receivedDate" type="date" defaultValue={today} />
          </Field>
        )}
        <div className="flex items-end justify-end sm:col-span-2 lg:col-span-6">
          <Button type="submit" disabled={pending}>
            <Plus /> {pending ? "Adding…" : "Add to schedule"}
          </Button>
        </div>
      </form>
    </div>
  );
}
