"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { importFloors, type FloorImportState } from "@/lib/actions/floor-import";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

export function FloorImportForm({ properties, today }: { properties: { id: string; name: string }[]; today: string }) {
  const [state, onSubmit, pending] = useFormAction<FloorImportState>(importFloors, { ok: null });
  const [allot, setAllot] = useState(false);
  useEffect(() => {
    if (state.ok === true) toast.success(state.message);
    else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" encType="multipart/form-data">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="propertyId">Property</Label>
          <Select id="propertyId" name="propertyId" required defaultValue={properties[0]?.id}>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="files">Excel or CSV file(s)</Label>
          <Input id="files" name="files" type="file" multiple accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" required className="pt-1.5" />
        </div>
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="allotTagged" checked={allot} onChange={(e) => setAllot(e.target.checked)} className="size-4 accent-primary" />
            Also allot tagged seats to matching startups
          </label>
          <p className="text-xs text-muted-foreground">
            Where the <b>Tag Tenants</b> column names a startup you have already added, those seats are allotted to it at the seat plan&apos;s price.
            Rent then appears on its monthly invoice, so check the start date.
          </p>
          {allot && (
            <label className="flex w-fit items-center gap-2 text-sm">
              Allotments start on
              <Input name="allotFrom" type="date" required defaultValue={today} className="w-44" />
            </label>
          )}
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending}>
            <Upload /> {pending ? "Importing…" : "Import"}
          </Button>
        </div>
      </form>

      {state.ok !== null && (
        <div className="flex flex-col gap-3" role="status">
          <p className={state.ok ? "font-semibold text-success" : "font-semibold text-danger"}>{state.message}</p>
          {"warnings" in state && state.warnings && state.warnings.length > 0 && (
            <div className="rounded-md border-l-4 border-accent bg-accent-soft/60 p-3 text-sm">
              <div className="mb-1 font-semibold text-accent-foreground">Please check</div>
              <ul className="list-disc pl-5 text-accent-foreground">
                {state.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
