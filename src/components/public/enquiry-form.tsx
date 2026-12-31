"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { CheckCircle2 } from "lucide-react";
import { submitEnquiry, type EnquiryState } from "@/lib/actions/enquiries";
import { ORG_TYPES, ORG_TYPE_LABEL } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { PrivacyNotice } from "@/components/public/privacy-notice";
import { Input, Label, Select, Textarea } from "@/components/ui/input";

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function EnquiryForm() {
  const [state, onSubmit, pending] = useFormAction<EnquiryState>(submitEnquiry, { ok: null });

  if (state.ok === true) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center" role="status">
        <div className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="size-6" />
        </div>
        <p className="text-lg font-semibold">Request received</p>
        <p className="max-w-md text-sm text-muted-foreground">{state.message}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <input type="text" name="company_fax" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Organisation</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="orgName" label="Organisation name *">
            <Input id="orgName" name="orgName" required minLength={2} placeholder="e.g. Sunrise Startup Hub" />
          </Field>
          <Field id="orgType" label="Type *">
            <Select id="orgType" name="orgType" defaultValue="INCUBATOR">
              {ORG_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ORG_TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="city" label="City">
            <Input id="city" name="city" placeholder="e.g. Ahmedabad" />
          </Field>
          <Field id="website" label="Website">
            <Input id="website" name="website" placeholder="https://" />
          </Field>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Size</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="startupsCount" label="Startups / companies" hint="Incubatees or member companies">
            <Input id="startupsCount" name="startupsCount" type="number" min={0} inputMode="numeric" placeholder="e.g. 30" />
          </Field>
          <Field id="staffCount" label="Your own staff" hint="Employees who book rooms">
            <Input id="staffCount" name="staffCount" type="number" min={0} inputMode="numeric" placeholder="e.g. 15" />
          </Field>
          <Field id="roomsCount" label="Bookable rooms" hint="Meeting rooms, halls, booths">
            <Input id="roomsCount" name="roomsCount" type="number" min={0} inputMode="numeric" placeholder="e.g. 6" />
          </Field>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Contact person</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="contactName" label="Full name *">
            <Input id="contactName" name="contactName" required minLength={2} autoComplete="name" />
          </Field>
          <Field id="designation" label="Designation">
            <Input id="designation" name="designation" placeholder="e.g. Facility Manager" />
          </Field>
          <Field id="email" label="Work email *">
            <Input id="email" name="email" type="email" required autoComplete="email" />
          </Field>
          <Field id="phone" label="Phone *">
            <Input id="phone" name="phone" type="tel" required minLength={8} autoComplete="tel" placeholder="+91" />
          </Field>
        </div>
        <Field id="message" label="Anything else?">
          <Textarea id="message" name="message" maxLength={2000} placeholder="Your rooms, how you charge startups, when you'd like to start…" />
        </Field>
      </fieldset>

      {state.ok === false && (
        <p className="text-sm text-danger" role="alert">
          {state.message}
        </p>
      )}
      <PrivacyNotice purpose="to reply to your enquiry and set up your organisation" />
      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {pending ? "Sending…" : "Request access"}
      </Button>
    </form>
  );
}
