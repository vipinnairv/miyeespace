"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect } from "react";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { importStartups, type ImportState } from "@/lib/actions/import";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function ImportForm() {
  const [state, onSubmit, pending] = useFormAction<ImportState>(importStartups, { ok: null });
  useEffect(() => {
    if (state.ok === true) toast.success(state.message);
    else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" encType="multipart/form-data">
        <div className="flex min-w-64 flex-1 flex-col gap-1.5">
          <Label htmlFor="csv">CSV file</Label>
          <Input id="csv" name="csv" type="file" accept=".csv,text/csv" required />
        </div>
        <Button type="submit" disabled={pending}>
          <Upload /> {pending ? "Importing… (this can take a minute)" : "Import startups"}
        </Button>
      </form>

      {state.ok !== null && (
        <div className="flex flex-col gap-3" role="status">
          <p className={state.ok ? "font-semibold text-success" : "font-semibold text-danger"}>{state.message}</p>
          {state.created && state.created.length > 0 && (
            <div className="rounded-md bg-success-soft p-3 text-sm">
              <span className="font-semibold">Added:</span> {state.created.join(", ")}
            </div>
          )}
          {state.errors && state.errors.length > 0 && (
            <ul className="list-disc rounded-md bg-danger-soft py-3 pr-3 pl-8 text-sm text-danger">
              {state.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
