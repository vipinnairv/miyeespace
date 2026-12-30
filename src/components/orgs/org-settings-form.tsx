"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { saveOrganizationSettings } from "@/lib/actions/organizations";
import type { SaveState } from "@/lib/actions/startups";
import { TIER_LABEL } from "@/lib/domain";
import type { Tables } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";

function Field({ id, label, hint, className, children }: { id: string; label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Login-screen branding, contact details, GST and tier credits for one organisation. */
export function OrgSettingsForm({ org, asCommander = false }: { org: Tables<"organizations">; asCommander?: boolean }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveOrganizationSettings, { ok: null });
  const [color, setColor] = useState(org.brand_color);
  const [logoPreview, setLogoPreview] = useState<string | null>(org.logo_url);

  useEffect(() => {
    if (state.ok === true) toast.success(state.message);
    else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8" encType="multipart/form-data">
      {asCommander && <input type="hidden" name="orgId" value={org.id} />}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Login screen</legend>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Field id="logo" label="Logo" hint="PNG, JPG, WEBP or SVG, up to 1 MB. A square logo looks best.">
            <Input
              id="logo"
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setLogoPreview(URL.createObjectURL(f));
              }}
            />
            {org.logo_url && (
              <label className="mt-1 flex items-center gap-2 text-sm">
                <input type="checkbox" name="removeLogo" className="size-4 accent-primary" /> Remove current logo
              </label>
            )}
          </Field>
          <div className="grid size-20 place-items-center rounded-md border bg-surface">
            {logoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview
              <img src={logoPreview} alt="Logo preview" className="size-16 object-contain" />
            ) : (
              <span className="text-xs text-muted-foreground">No logo</span>
            )}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <Field id="brandColor" label="Brand colour">
            <div className="flex items-center gap-2">
              <input
                id="brandColor"
                name="brandColor"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-md border bg-card p-1"
              />
              <code className="text-sm">{color}</code>
            </div>
          </Field>
          <Field id="tagline" label="Tagline" hint="One line under your name, e.g. “Startup incubator · Bengaluru”.">
            <Input id="tagline" name="tagline" maxLength={120} defaultValue={org.tagline ?? ""} />
          </Field>
        </div>
        <Field id="loginMessage" label="Welcome message" hint="Shown on your sign-in page. Booking rules, timings, who to contact.">
          <Textarea id="loginMessage" name="loginMessage" maxLength={600} rows={4} defaultValue={org.login_message ?? ""} />
        </Field>
        <div
          className="flex items-center gap-3 rounded-md border p-3 text-sm"
          style={{ background: `color-mix(in srgb, ${color} 10%, white)` }}
        >
          <span className="rounded-md px-3 py-1.5 font-semibold text-white" style={{ background: color }}>
            Email me a sign-in link
          </span>
          <span className="text-muted-foreground">Preview of your button colour</span>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Contact details</legend>
        <Field id="address" label="Address" className="sm:col-span-2">
          <Input id="address" name="address" defaultValue={org.address ?? ""} />
        </Field>
        <Field id="cityS" label="City">
          <Input id="cityS" name="city" defaultValue={org.city ?? ""} />
        </Field>
        <Field id="websiteS" label="Website">
          <Input id="websiteS" name="website" defaultValue={org.website ?? ""} />
        </Field>
        <Field id="contactEmailS" label="Contact email">
          <Input id="contactEmailS" name="contactEmail" type="email" defaultValue={org.contact_email ?? ""} />
        </Field>
        <Field id="contactPhoneS" label="Contact phone">
          <Input id="contactPhoneS" name="contactPhone" defaultValue={org.contact_phone ?? ""} />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Monthly free credits by tier
        </legend>
        {(
          [
            ["creditsDrawingBoard", "DRAWING_BOARD", org.credits_drawing_board],
            ["creditsLaunchpad", "LAUNCHPAD", org.credits_launchpad],
            ["creditsLiftoff", "LIFTOFF", org.credits_liftoff],
          ] as const
        ).map(([name, tier, value]) => (
          <Field key={name} id={name} label={TIER_LABEL[tier]}>
            <Input id={name} name={name} type="number" min={0} step="0.5" required defaultValue={Number(value)} />
          </Field>
        ))}
        <p className="text-xs text-muted-foreground sm:col-span-3">
          Used only for startups with no seats allotted (e.g. virtual incubatees). Startups renting seats get free
          credits from their property&apos;s rule under Properties &amp; pricing.
        </p>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Statements and invoices</legend>
        <Field id="gstRate" label="GST rate (%)" hint="0 = GST-exempt: statements show no tax lines.">
          <Input id="gstRate" name="gstRate" type="number" min={0} max={28} step="0.01" defaultValue={Number(org.gst_rate)} />
        </Field>
        <Field id="gstin" label="GSTIN" hint="Printed on statements when GST applies.">
          <Input id="gstin" name="gstin" maxLength={15} defaultValue={org.gstin ?? ""} />
        </Field>
        <Field id="invoicePrefix" label="Invoice number prefix" hint="Issued invoices are numbered PREFIX/2026-27/0001.">
          <Input id="invoicePrefix" name="invoicePrefix" maxLength={12} required pattern="[A-Za-z0-9\-]{1,12}" defaultValue={org.invoice_prefix} />
        </Field>
        <Field id="creditNotePrefix" label="Credit note prefix" hint="Own series: CN/2026-27/0001.">
          <Input id="creditNotePrefix" name="creditNotePrefix" maxLength={12} required pattern="[A-Za-z0-9\-]{1,12}" defaultValue={org.credit_note_prefix} />
        </Field>
        <Field id="debitNotePrefix" label="Debit note prefix" hint="Own series: DN/2026-27/0001.">
          <Input id="debitNotePrefix" name="debitNotePrefix" maxLength={12} required pattern="[A-Za-z0-9\-]{1,12}" defaultValue={org.debit_note_prefix} />
        </Field>
        <Field id="sacCode" label="SAC code" hint="Printed on invoices. 997212 = rental of non-residential property.">
          <Input id="sacCode" name="sacCode" maxLength={8} pattern="\d{4,8}" required defaultValue={org.sac_code} />
        </Field>
        <Field id="paymentTermsDays" label="Payment due after (days)" hint="Due date = invoice date + these days.">
          <Input id="paymentTermsDays" name="paymentTermsDays" type="number" min={0} max={90} required defaultValue={org.payment_terms_days} />
        </Field>
        <Field id="stateS" label="Your state" hint="e.g. Gujarat (24). Invoices to the same state split GST into CGST + SGST; others get IGST.">
          <Input id="stateS" name="state" maxLength={60} defaultValue={org.state ?? ""} />
        </Field>
      </fieldset>

      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
