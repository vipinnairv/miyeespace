"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { BadgeCheck, Clock } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { approveLease, saveLease } from "@/lib/actions/tenants";
import type { SaveState } from "@/lib/actions/startups";
import type { Tables } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";

const UNIT_TYPES = ["Coworking", "Private cabin", "Managed office", "Virtual office", "Lab"];
const SPACE_TYPES = ["Furnished", "Semi-furnished", "Bare shell"];

export function LeaseApproval({ startupId, approvedAt, approvedBy }: { startupId: string; approvedAt: string | null; approvedBy: string | null }) {
  const [busy, start] = useTransition();
  if (approvedAt) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        <BadgeCheck className="size-4 shrink-0" />
        <span>
          Lease approved{approvedBy ? ` by ${approvedBy}` : ""} on{" "}
          {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(approvedAt))}.
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <Clock className="size-4 shrink-0" />
      <span className="flex-1">Lease waiting for approval. Check the dates, rent, deposit and lock-in, then approve.</span>
      <Button
        size="sm"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await approveLease(startupId);
            if (r.ok) toast.success(r.message);
            else toast.error(r.message);
          })
        }
      >
        <BadgeCheck /> Approve lease
      </Button>
    </div>
  );
}

export function LeaseForm({ startup: s }: { startup: Tables<"startups"> }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveLease, { ok: null });
  useToastResult(state);
  const v = (x: string | number | null) => (x === null ? "" : String(x));
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={s.id} />
      <fieldset className="grid gap-4 rounded-md border p-4 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="px-1 text-sm font-bold">Tenancy</legend>
        <Field id="tenantStatus" label="Status">
          <Select id="tenantStatus" name="tenantStatus" defaultValue={s.tenant_status}>
            <option value="ACTIVE">Active</option>
            <option value="ON_NOTICE">On notice</option>
            <option value="EXITED">Exited</option>
          </Select>
        </Field>
        <Field id="unitType" label="Unit type">
          <Input id="unitType" name="unitType" list="unit-types" maxLength={40} defaultValue={v(s.unit_type)} placeholder="Coworking" />
          <datalist id="unit-types">{UNIT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field id="spaceType" label="Space type">
          <Input id="spaceType" name="spaceType" list="space-types" maxLength={40} defaultValue={v(s.space_type)} placeholder="Furnished" />
          <datalist id="space-types">{SPACE_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field id="handoverDate" label="Handover date">
          <Input id="handoverDate" name="handoverDate" type="date" defaultValue={v(s.handover_date)} />
        </Field>
        <Field id="actualHandoverDate" label="Actual handover">
          <Input id="actualHandoverDate" name="actualHandoverDate" type="date" defaultValue={v(s.actual_handover_date)} />
        </Field>
        <Field id="source" label="Source" hint="How they came to you, e.g. Cohort 2026, referral.">
          <Input id="source" name="source" maxLength={60} defaultValue={v(s.source)} />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 rounded-md border p-4 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="px-1 text-sm font-bold">Lock-in, notice and payment</legend>
        <p className="-mt-1 text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
          Lease period is the contract start and end on the Overview tab. Changing these terms asks for approval again.
        </p>
        <Field id="lockInMonths" label="Lock-in (months)">
          <Input id="lockInMonths" name="lockInMonths" type="number" min={0} max={240} step="0.5" defaultValue={v(s.lock_in_months)} />
        </Field>
        <Field id="lockInEnd" label="Lock-in ends" hint="Leave blank to count from the contract start.">
          <Input id="lockInEnd" name="lockInEnd" type="date" defaultValue={v(s.lock_in_end)} />
        </Field>
        <Field id="noticeDays" label="Notice period (days)">
          <Input id="noticeDays" name="noticeDays" type="number" min={0} max={365} defaultValue={v(s.notice_days)} />
        </Field>
        <Field id="noticeDate" label="Date of notice" hint="When the startup gave notice to leave.">
          <Input id="noticeDate" name="noticeDate" type="date" defaultValue={v(s.notice_date)} />
        </Field>
        <Field id="paymentDueDay" label="Payment due (day of month)">
          <Input id="paymentDueDay" name="paymentDueDay" type="number" min={1} max={31} defaultValue={v(s.payment_due_day)} />
        </Field>
        <Field id="rentFreeDays" label="Rent-free period (days)">
          <Input id="rentFreeDays" name="rentFreeDays" type="number" min={0} max={365} defaultValue={v(s.rent_free_days)} />
        </Field>
        <Field id="securityDeposit" label="Security deposit (₹)">
          <Input id="securityDeposit" name="securityDeposit" type="number" min={0} step="0.01" defaultValue={v(s.security_deposit)} />
        </Field>
        <Field id="depositMonths" label="Deposit (months of rent)">
          <Input id="depositMonths" name="depositMonths" type="number" min={0} max={60} step="0.5" defaultValue={v(s.deposit_months)} />
        </Field>
        <Field id="poNumber" label="Purchase order no.">
          <Input id="poNumber" name="poNumber" maxLength={60} defaultValue={v(s.po_number)} />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 rounded-md border p-4 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="px-1 text-sm font-bold">Agreement</legend>
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="agreementSigned" defaultChecked={s.agreement_signed} className="size-4 accent-primary" />
          <span className="font-semibold">Agreement signed</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" name="agreementRegistered" defaultChecked={s.agreement_registered} className="size-4 accent-primary" />
          <span className="font-semibold">Agreement registered</span>
        </label>
        <Field id="agreementRegNo" label="Registration no.">
          <Input id="agreementRegNo" name="agreementRegNo" maxLength={60} defaultValue={v(s.agreement_reg_no)} />
        </Field>
        <Field id="agreementRegDate" label="Registration date">
          <Input id="agreementRegDate" name="agreementRegDate" type="date" defaultValue={v(s.agreement_reg_date)} />
        </Field>
        <Field id="stampDuty" label="Stamp duty (₹)">
          <Input id="stampDuty" name="stampDuty" type="number" min={0} step="0.01" defaultValue={v(s.stamp_duty)} />
        </Field>
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save lease"}
        </Button>
      </div>
    </form>
  );
}
