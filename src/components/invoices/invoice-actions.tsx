"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Send, Trash2, XCircle } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { discardInvoice, generateInvoices, issueInvoices } from "@/lib/actions/invoices";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

export function GenerateInvoicesForm({ month, defaultDate }: { month: string; defaultDate: string }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(generateInvoices, { ok: null });
  useToastResult(state);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="month" value={month} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="type">Invoice type</Label>
        <Select id="type" name="type" defaultValue="CONTRACTED">
          <option value="CONTRACTED">Contracted: seat rent for the month</option>
          <option value="USAGE">Consumption: rooms beyond free credits and other charges</option>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invoiceDate">Invoice date</Label>
        <Input id="invoiceDate" name="invoiceDate" type="date" required defaultValue={defaultDate} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Preparing…" : "Make drafts"}
      </Button>
    </form>
  );
}

function useRun() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>, question?: string) => {
    if (question && !confirm(question)) return;
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  };
  return [pending, run] as const;
}

export function IssueAllButton({ ids }: { ids: string[] }) {
  const [pending, run] = useRun();
  return (
    <Button
      disabled={pending || ids.length === 0}
      onClick={() => run(() => issueInvoices(ids), `Issue ${ids.length} draft invoice(s)? Each gets the next invoice number.`)}
    >
      <Send /> {pending ? "Issuing…" : `Issue ${ids.length} draft${ids.length === 1 ? "" : "s"}`}
    </Button>
  );
}

export function InvoiceRowActions({ id, status, label }: { id: string; status: string; label: string }) {
  const [pending, run] = useRun();
  if (status === "CANCELLED") return null;
  return (
    <div className="flex justify-end gap-1">
      {status === "DRAFT" && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => issueInvoices([id]))} aria-label={`Issue ${label}`}>
          <Send /> Issue
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        aria-label={status === "DRAFT" ? `Delete draft for ${label}` : `Cancel ${label}`}
        title={status === "DRAFT" ? "Delete draft" : "Cancel invoice"}
        onClick={() =>
          run(
            () => discardInvoice(id),
            status === "DRAFT" ? `Delete the draft for ${label}?` : `Cancel invoice ${label}? Its number stays used.`,
          )
        }
      >
        {status === "DRAFT" ? <Trash2 /> : <XCircle />}
      </Button>
    </div>
  );
}
