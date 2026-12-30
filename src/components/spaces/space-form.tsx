"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { saveSpace } from "@/lib/actions/spaces";
import type { SaveState } from "@/lib/actions/startups";
import { APPROVAL_CATEGORIES, CAPACITY_RULE, CATEGORY_LABEL, LONG_TERM_CATEGORIES } from "@/lib/domain";
import type { Enums, Tables } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

type Category = Enums<"space_category">;

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

type PropertyOption = Pick<Tables<"properties">, "id" | "name" | "credit_value">;

export function SpaceForm({ space, properties }: { space?: Tables<"spaces">; properties: PropertyOption[] }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveSpace, { ok: null });
  const [category, setCategory] = useState<Category>(space?.category ?? "MEETING_ROOM");
  const [propertyId, setPropertyId] = useState(space?.property_id ?? properties[0]?.id ?? "");
  const [credits, setCredits] = useState(Number(space?.hourly_credit_cost ?? 1));
  const creditValue = Number(properties.find((p) => p.id === propertyId)?.credit_value ?? 0);
  const [requiresApproval, setRequiresApproval] = useState(space?.requires_approval ?? false);
  const longTerm = LONG_TERM_CATEGORIES.includes(category);
  const rule = CAPACITY_RULE[category];

  useEffect(() => {
    if (state.ok === true) toast.success(state.message);
    else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" encType="multipart/form-data">
      {space && <input type="hidden" name="id" value={space.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required defaultValue={space?.name} placeholder="e.g. MD_3, Board Room" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="propertyId">Property</Label>
          <Select id="propertyId" name="propertyId" value={propertyId} onChange={(e) => setPropertyId(e.target.value)} required>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="location">Location</Label>
          <Input id="location" name="location" defaultValue={space?.location ?? ""} placeholder="e.g. GF, Block A" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="description">Short description</Label>
          <Input id="description" name="description" defaultValue={space?.description ?? ""} placeholder="e.g. 6 seater meeting room with TV" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="category">Type</Label>
          <Select
            id="category"
            name="category"
            value={category}
            disabled={Boolean(space)}
            onChange={(e) => {
              const c = e.target.value as Category;
              setCategory(c);
              setRequiresApproval(APPROVAL_CATEGORIES.includes(c));
            }}
          >
            <optgroup label="Bookable by the hour">
              {(Object.keys(CATEGORY_LABEL) as Category[])
                .filter((c) => !LONG_TERM_CATEGORIES.includes(c))
                .map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Allocated to a startup">
              {LONG_TERM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </optgroup>
          </Select>
          {space && <input type="hidden" name="category" value={category} />}
          {space && <span className="text-xs text-muted-foreground">Type can&apos;t change once a space exists.</span>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="capacity">Seats</Label>
          <Input
            id="capacity"
            name="capacity"
            type="number"
            required
            min={rule?.min ?? 1}
            max={rule?.max}
            defaultValue={space?.capacity}
          />
          {rule && <span className="text-xs text-muted-foreground">{rule.min}–{rule.max} seats for this type.</span>}
        </div>
        {!longTerm && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hourlyCreditCost">Credits per hour</Label>
            <Input
              id="hourlyCreditCost"
              name="hourlyCreditCost"
              type="number"
              min={0}
              step="0.05"
              required
              value={credits}
              onChange={(e) => setCredits(Number(e.target.value))}
            />
            <span className="text-xs text-muted-foreground">
              = {inr(credits * creditValue)} an hour for startups at this property&apos;s {inr(creditValue)} per credit.
            </span>
          </div>
        )}
      </div>

      {!longTerm && (
        <fieldset className="grid gap-4 rounded-md border p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-bold">Outside bookings and day rates (optional)</legend>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="externalHourlyRate">₹ per hour for outside parties</Label>
            <Input id="externalHourlyRate" name="externalHourlyRate" type="number" min={0} step="1" defaultValue={space?.external_hourly_rate ?? ""} placeholder="e.g. 1000" />
            <span className="text-xs text-muted-foreground">Leave blank if outsiders can&apos;t book this space.</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="externalMinHours">Minimum hours for outside parties</Label>
            <Input id="externalMinHours" name="externalMinHours" type="number" min={0.5} step="0.5" defaultValue={space?.external_min_hours ?? ""} placeholder="e.g. 3" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fullDayPrice">Full-day price (₹)</Label>
            <Input id="fullDayPrice" name="fullDayPrice" type="number" min={0} step="1" defaultValue={space?.full_day_price ?? ""} placeholder="e.g. 24000" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="halfDayPrice">Half-day price (₹)</Label>
            <Input id="halfDayPrice" name="halfDayPrice" type="number" min={0} step="1" defaultValue={space?.half_day_price ?? ""} placeholder="e.g. 12000" />
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="photos">Photos</Label>
        {space && space.photo_urls.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {space.photo_urls.map((url) => (
              <label key={url} className="flex flex-col items-center gap-1 text-xs">
                {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded photo */}
                <img src={url} alt="" className="h-20 w-28 rounded-md border object-cover" />
                <span className="flex items-center gap-1">
                  <input type="checkbox" name="removePhoto" value={url} className="size-3.5 accent-primary" /> Remove
                </span>
              </label>
            ))}
          </div>
        )}
        <Input id="photos" name="photos" type="file" multiple accept="image/png,image/jpeg,image/webp" />
        <span className="text-xs text-muted-foreground">PNG, JPG or WEBP, up to 2 MB each, 6 per space. Shown on the booking cards.</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {!longTerm && (
          <label className="flex items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              name="requiresApproval"
              checked={requiresApproval}
              onChange={(e) => setRequiresApproval(e.target.checked)}
              className="size-4 accent-primary"
            />
            Bookings need admin approval
          </label>
        )}
        {!longTerm && (
          <>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name="startupsCanBook" defaultChecked={space?.startups_can_book ?? true} className="size-4 accent-primary" />
              Startups can book it themselves (untick for admin-only, &ldquo;private&rdquo; rooms)
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name="outsidersAllowed" defaultChecked={space?.outsiders_allowed ?? true} className="size-4 accent-primary" />
              Can be booked for outside parties
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="color" name="color" defaultValue={space?.color ?? "#0f766e"} aria-label="Calendar colour" className="h-6 w-10 cursor-pointer rounded border" />
              Colour on the calendar
            </label>
          </>
        )}
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={space?.is_active ?? true} className="size-4 accent-primary" />
          Open for use (untick to close it for maintenance)
        </label>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : space ? "Save changes" : "Add space"}
        </Button>
      </div>
    </form>
  );
}
