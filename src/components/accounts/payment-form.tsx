"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { deletePayment, recordPayment } from "@/lib/actions/accounts";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";

export type OpenInvoiceOption = { id: string; invoiceNo: string; balance: number };
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

export function PaymentForm({
  startups,
  startupId: fixedStartup,
  openInvoices,
  today,
}: {
  /** For the payments page: pick a startup. */
  startups?: { id: string; name: string; open: OpenInvoiceOption[] }[];
  /** For a startup's account tab. */
  startupId?: string;
  openInvoices?: OpenInvoiceOption[];
  today: string;
}) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(recordPayment, { ok: null });
  const form = useRef<HTMLFormElement>(null);
  const [startupId, setStartupId] = useState(fixedStartup ?? "");
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [tds, setTds] = useState("");
  useToastResult(state, () => {
    form.current?.reset();
    setInvoiceId("");
    setAmount("");
    setTds("");
  });
  const open = fixedStartup ? (openInvoices ?? []) : (startups?.find((s) => s.id === startupId)?.open ?? []);
  const chosen = open.find((o) => o.id === invoiceId);

  return (
    <form ref={form} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      {fixedStartup ? (
        <input type="hidden" name="startupId" value={fixedStartup} />
      ) : (
        <Field id="pay-startup" label="Startup" className="lg:col-span-2">
          <Select
            id="pay-startup"
            name="startupId"
            required
            value={startupId}
            onChange={(e) => {
              setStartupId(e.target.value);
              setInvoiceId("");
            }}
          >
            <option value="">Choose…</option>
            {startups?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.open.length ? ` · ${s.open.length} unpaid` : ""}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field id="pay-invoice" label="Against invoice" className="lg:col-span-2">
        <Select
          id="pay-invoice"
          name="invoiceId"
          value={invoiceId}
          onChange={(e) => {
            setInvoiceId(e.target.value);
            const o = open.find((x) => x.id === e.target.value);
            if (o) {
              setAmount(String(o.balance));
              setTds("");
            }
          }}
        >
          <option value="">Advance / on account</option>
          {open.map((o) => (
            <option key={o.id} value={o.id}>
              {o.invoiceNo} · {inr(o.balance)} due
            </option>
          ))}
        </Select>
      </Field>
      <Field id="pay-date" label="Received on">
        <Input id="pay-date" name="receivedOn" type="date" required defaultValue={today} />
      </Field>
      <Field id="pay-mode" label="Mode">
        <Select id="pay-mode" name="mode" defaultValue="NEFT">
          {(
            [
              ["NEFT", "NEFT"],
              ["RTGS", "RTGS"],
              ["IMPS", "IMPS"],
              ["UPI", "UPI"],
              ["CHEQUE", "Cheque"],
              ["CASH", "Cash"],
              ["OTHER", "Other"],
            ] as const
          ).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="pay-amount" label="Amount received (₹)">
        <Input
          id="pay-amount"
          name="amount"
          type="number"
          min={0}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      <Field id="pay-tds" label="TDS deducted (₹)" hint={chosen ? "Received + TDS settles the invoice." : undefined}>
        <Input
          id="pay-tds"
          name="tds"
          type="number"
          min={0}
          step="0.01"
          value={tds}
          onChange={(e) => {
            setTds(e.target.value);
            if (chosen) setAmount(String(Math.max(Math.round((chosen.balance - (Number(e.target.value) || 0)) * 100) / 100, 0)));
          }}
        />
      </Field>
      <Field id="pay-ref" label="UTR / cheque no." className="lg:col-span-2">
        <Input id="pay-ref" name="reference" maxLength={100} />
      </Field>
      <Field id="pay-note" label="Note" className="lg:col-span-2">
        <Input id="pay-note" name="note" maxLength={300} />
      </Field>
      <div className="flex items-end justify-end lg:col-span-2">
        <Button type="submit" disabled={pending}>
          <Plus /> {pending ? "Saving…" : "Record payment"}
        </Button>
      </div>
    </form>
  );
}

export function DeletePaymentButton({ id }: { id: string }) {
  const [busy, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={busy}
      aria-label="Remove payment"
      onClick={() =>
        confirm("Remove this payment?") &&
        start(async () => {
          const r = await deletePayment(id);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
        })
      }
    >
      <Trash2 />
    </Button>
  );
}
