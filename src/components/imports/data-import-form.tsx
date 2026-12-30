"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { importConsumption, importRoomSettings, importTenantMaster, type DataImportState } from "@/lib/actions/data-import";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";

const ACTIONS = { tenants: importTenantMaster, rooms: importRoomSettings, consumption: importConsumption };
const LABEL: Record<string, string> = {
  updated: "Updated",
  created: "Created",
  added: "Added",
  unchanged: "Up to date",
  alreadyInvoiced: "Invoiced earlier",
  skipped: "Skipped",
};

export function DataImportForm({ kind, properties }: { kind: keyof typeof ACTIONS; properties?: { id: string; name: string }[] }) {
  const [state, onSubmit, pending] = useFormAction<DataImportState>(ACTIONS[kind], { ok: null });
  const form = useRef<HTMLFormElement>(null);
  useToastResult(state);
  return (
    <div className="flex flex-col gap-4">
      <form ref={form} onSubmit={onSubmit} className="flex flex-col gap-3">
        <input
          name="file"
          type="file"
          required
          accept=".xlsx,.csv"
          aria-label="Excel file"
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-primary"
        />
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="checkOnly" defaultChecked className="size-4 accent-primary" /> Check only, don&apos;t save
          </label>
          {kind === "tenants" && (
            <label className="flex items-center gap-2">
              <input type="checkbox" name="createMissing" className="size-4 accent-primary" /> Create active companies not found here
            </label>
          )}
          {kind === "consumption" && (
            <label className="flex items-center gap-2">
              <input type="checkbox" name="includeInvoiced" className="size-4 accent-primary" /> Also bring rows already invoiced in the old system
            </label>
          )}
          {kind === "rooms" && properties && (
            <label className="flex items-center gap-2">
              Rooms not found:
              <Select name="createPropertyId" defaultValue="" className="h-8 w-auto">
                <option value="">Skip them</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    Add at {p.name}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>
        <Button type="submit" disabled={pending} className="self-start">
          <Upload /> {pending ? "Reading…" : "Import"}
        </Button>
      </form>
      {state.ok !== null && state.counts && (
        <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            {state.checkOnly && <Badge variant="accent">Check only</Badge>}
            {Object.entries(state.counts).map(([k, v]) => (
              <Badge key={k} variant={k === "skipped" && v ? "danger" : v ? "success" : "muted"}>
                {LABEL[k] ?? k}: {v}
              </Badge>
            ))}
          </div>
          {state.checkOnly && <p className="text-muted-foreground">Looks right? Untick &ldquo;Check only&rdquo; and import again to save.</p>}
          {state.warnings && state.warnings.length > 0 && (
            <ul className="max-h-64 list-disc overflow-y-auto pl-5 text-xs text-muted-foreground">
              {state.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
