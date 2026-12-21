"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect } from "react";
import { toast } from "sonner";
import { updateOrganizationCore } from "@/lib/actions/organizations";
import type { SaveState } from "@/lib/actions/startups";
import { ORG_TYPES, ORG_TYPE_LABEL } from "@/lib/domain";
import type { Tables } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

/** Commander-only: name, link name, type and on/off. */
export function OrgCoreForm({ org }: { org: Tables<"organizations"> }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(updateOrganizationCore, { ok: null });
  useEffect(() => {
    if (state.ok === true) toast.success(state.message);
    else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={org.id} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="core-name">Name</Label>
          <Input id="core-name" name="name" required defaultValue={org.name} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="core-slug">Link name</Label>
          <Input id="core-slug" name="slug" required defaultValue={org.slug} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="core-type">Type</Label>
          <Select id="core-type" name="orgType" defaultValue={org.org_type}>
            {ORG_TYPES.map((t) => (
              <option key={t} value={t}>
                {ORG_TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={org.is_active} className="size-4 accent-primary" />
          Active (untick to pause: nobody in this organisation can sign in)
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
