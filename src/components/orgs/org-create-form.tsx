"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createOrganization } from "@/lib/actions/organizations";
import type { SaveState } from "@/lib/actions/startups";
import { ORG_TYPES, ORG_TYPE_LABEL } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

export type OrgPrefill = {
  enquiryId?: string;
  name?: string;
  orgType?: string;
  city?: string | null;
  website?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  adminName?: string;
  adminEmail?: string;
};

export function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function OrgCreateForm({ prefill, origin }: { prefill: OrgPrefill; origin: string }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(createOrganization, { ok: null });
  const [slug, setSlug] = useState(slugify(prefill.name ?? ""));
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      {prefill.enquiryId && <input type="hidden" name="enquiryId" value={prefill.enquiryId} />}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Organisation</legend>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="name">Name *</Label>
          <Input
            id="name"
            name="name"
            required
            defaultValue={prefill.name}
            onChange={(e) => !slugTouched && setSlug(slugify(e.target.value))}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="slug">Link name *</Label>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-muted-foreground">{origin}/o/</span>
            <Input
              id="slug"
              name="slug"
              required
              value={slug}
              pattern="[a-z0-9](?:[a-z0-9\-]{0,38}[a-z0-9])?"
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">Their branded sign-in page. Lowercase letters, numbers and dashes.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="orgType">Type</Label>
          <Select id="orgType" name="orgType" defaultValue={prefill.orgType ?? "INCUBATOR"}>
            {ORG_TYPES.map((t) => (
              <option key={t} value={t}>
                {ORG_TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="city">City</Label>
          <Input id="city" name="city" defaultValue={prefill.city ?? ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="contactEmail">Contact email (shown on login page)</Label>
          <Input id="contactEmail" name="contactEmail" type="email" defaultValue={prefill.contactEmail ?? ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="contactPhone">Contact phone</Label>
          <Input id="contactPhone" name="contactPhone" defaultValue={prefill.contactPhone ?? ""} />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" defaultValue={prefill.website ?? ""} />
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">First admin</legend>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="adminName">Full name *</Label>
          <Input id="adminName" name="adminName" required defaultValue={prefill.adminName} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="adminEmail">Email *</Label>
          <Input id="adminEmail" name="adminEmail" type="email" required defaultValue={prefill.adminEmail} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="adminPassword">First password</Label>
          <Input
            id="adminPassword"
            name="adminPassword"
            type="password"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          They sign in at the link above with this email and password, and can change it under My account. Share the
          password with them privately. Leave it blank to have them use an email sign-in link instead.
        </p>
      </fieldset>

      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="starterRooms" defaultChecked className="mt-0.5 size-4 accent-primary" />
        <span>
          <span className="font-semibold">Add 5 starter rooms</span>
          <span className="block text-muted-foreground">
            Meeting room, phone booth, boardroom, conference hall and courtyard. Their admin can rename or remove them.
          </span>
        </span>
      </label>

      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {pending ? "Creating…" : "Create organisation"}
      </Button>
    </form>
  );
}
