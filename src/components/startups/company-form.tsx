"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { saveCompany } from "@/lib/actions/tenants";
import type { SaveState } from "@/lib/actions/startups";
import type { Tables } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 rounded-md border p-4 sm:grid-cols-2 lg:grid-cols-3">
      <legend className="px-1 text-sm font-bold">{title}</legend>
      {hint && <p className="-mt-1 text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">{hint}</p>}
      {children}
    </fieldset>
  );
}

export function CompanyForm({ startup: s }: { startup: Tables<"startups"> }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveCompany, { ok: null });
  useToastResult(state);
  const v = (x: string | null) => x ?? "";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={s.id} />
      <Section title="Company">
        <Field id="legalName" label="Legal name" className="sm:col-span-2">
          <Input id="legalName" name="legalName" maxLength={200} defaultValue={v(s.legal_name)} placeholder="As on the PAN / incorporation certificate" />
        </Field>
        <Field id="alias" label="Brand name / alias">
          <Input id="alias" name="alias" maxLength={120} defaultValue={v(s.alias)} />
        </Field>
        <Field id="tenantCode" label="Tenant code">
          <Input id="tenantCode" name="tenantCode" maxLength={30} defaultValue={v(s.tenant_code)} placeholder="e.g. AMD147" />
        </Field>
        <Field id="pan" label="PAN">
          <Input id="pan" name="pan" maxLength={10} defaultValue={v(s.pan)} className="uppercase" placeholder="ABCDE1234F" />
        </Field>
        <Field id="tan" label="TAN">
          <Input id="tan" name="tan" maxLength={10} defaultValue={v(s.tan)} className="uppercase" placeholder="AHMA12345B" />
        </Field>
        <Field id="cin" label="CIN / LLPIN">
          <Input id="cin" name="cin" maxLength={21} defaultValue={v(s.cin)} className="uppercase" />
        </Field>
        <Field id="gstin" label="GSTIN">
          <Input id="gstin" name="gstin" maxLength={15} defaultValue={v(s.gstin)} className="uppercase" placeholder="Optional" />
        </Field>
        <Field id="contactPhone" label="Company phone">
          <Input id="contactPhone" name="contactPhone" type="tel" maxLength={30} defaultValue={v(s.contact_phone)} />
        </Field>
      </Section>

      <Section title="Billing address and invoice emails" hint="Printed on invoices. The state decides CGST + SGST or IGST.">
        <Field id="billingAddress" label="Bill-to address" className="sm:col-span-2 lg:col-span-3">
          <Textarea id="billingAddress" name="billingAddress" maxLength={500} defaultValue={v(s.billing_address)} />
        </Field>
        <Field id="city" label="City / district">
          <Input id="city" name="city" maxLength={80} defaultValue={v(s.city)} />
        </Field>
        <Field id="pincode" label="PIN code">
          <Input id="pincode" name="pincode" inputMode="numeric" maxLength={6} defaultValue={v(s.pincode)} />
        </Field>
        <Field id="state" label="State (place of supply)">
          <Input id="state" name="state" maxLength={60} defaultValue={v(s.state)} placeholder="e.g. Gujarat (24)" />
        </Field>
        <Field id="billingEmail" label="Invoices to (email)">
          <Input id="billingEmail" name="billingEmail" type="email" defaultValue={v(s.billing_email)} placeholder="accounts@startup.in" />
        </Field>
        <Field id="ccEmails" label="CC" hint="Separate with commas.">
          <Input id="ccEmails" name="ccEmails" defaultValue={v(s.cc_emails)} />
        </Field>
        <Field id="bccEmails" label="BCC">
          <Input id="bccEmails" name="bccEmails" defaultValue={v(s.bcc_emails)} />
        </Field>
        <Field id="accountingPoc" label="Accounting contact">
          <Input id="accountingPoc" name="accountingPoc" maxLength={120} defaultValue={v(s.accounting_poc)} />
        </Field>
        <Field id="collectionPoc" label="Collection contact (your team)">
          <Input id="collectionPoc" name="collectionPoc" maxLength={120} defaultValue={v(s.collection_poc)} />
        </Field>
        <Field id="invoiceTerms" label="Invoice terms for this startup" hint="Printed on its invoices instead of the standard terms." className="sm:col-span-2 lg:col-span-3">
          <Textarea id="invoiceTerms" name="invoiceTerms" maxLength={1000} defaultValue={v(s.invoice_terms)} />
        </Field>
      </Section>

      <Section title="Main contact">
        <Field id="pocName" label="Name">
          <Input id="pocName" name="pocName" maxLength={120} defaultValue={v(s.poc_name)} />
        </Field>
        <Field id="pocJobTitle" label="Job title">
          <Input id="pocJobTitle" name="pocJobTitle" maxLength={80} defaultValue={v(s.poc_job_title)} placeholder="e.g. Co-founder & CEO" />
        </Field>
        <Field id="pocEmail" label="Email">
          <Input id="pocEmail" name="pocEmail" type="email" defaultValue={v(s.poc_email)} />
        </Field>
        <Field id="pocPhone" label="Phone">
          <Input id="pocPhone" name="pocPhone" type="tel" maxLength={30} defaultValue={v(s.poc_phone)} />
        </Field>
        <Field id="pocAltPhone" label="Alternative phone">
          <Input id="pocAltPhone" name="pocAltPhone" type="tel" maxLength={30} defaultValue={v(s.poc_alt_phone)} />
        </Field>
      </Section>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save company details"}
        </Button>
      </div>
    </form>
  );
}
