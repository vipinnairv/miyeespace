"use client";

import { useRef, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { saveDocumentType } from "@/lib/actions/documents";
import type { SaveState } from "@/lib/actions/startups";
import { DOC_CATEGORY_LABEL } from "@/lib/documents";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

type DocType = { id: string; name: string; category: string; required: boolean; renewable: boolean; isActive: boolean };

function TypeForm({ type, onDone }: { type?: DocType; onDone?: () => void }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveDocumentType, { ok: null });
  const form = useRef<HTMLFormElement>(null);
  useToastResult(state, () => {
    if (!type) form.current?.reset();
    onDone?.();
  });
  const id = type?.id ?? "new";
  return (
    <form ref={form} onSubmit={onSubmit} className="flex flex-wrap items-center gap-3">
      {type && <input type="hidden" name="id" value={type.id} />}
      <Input name="name" aria-label="Document name" required maxLength={80} defaultValue={type?.name} placeholder="e.g. Udyam certificate" className="w-56" />
      <Select name="category" aria-label="Category" defaultValue={type?.category ?? "KYC"} className="w-36">
        <option value="KYC">KYC</option>
        <option value="LEGAL">Legal</option>
        <option value="INCUBATION">Incubation</option>
        <option value="OTHER">Other</option>
      </Select>
      <label className="flex items-center gap-1.5 text-sm">
        <input type="checkbox" name="required" defaultChecked={type?.required ?? true} className="size-4 accent-primary" id={`req-${id}`} /> Needed from all
      </label>
      <label className="flex items-center gap-1.5 text-sm">
        <input type="checkbox" name="renewable" defaultChecked={type?.renewable ?? false} className="size-4 accent-primary" /> Renewable
      </label>
      {type && (
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={type.isActive} className="size-4 accent-primary" /> In use
        </label>
      )}
      <Button type="submit" size="sm" disabled={pending}>
        {type ? "Save" : (
          <>
            <Plus /> Add
          </>
        )}
      </Button>
      {type && (
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      )}
    </form>
  );
}

export function DocumentTypes({ types }: { types: DocType[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y rounded-md border">
        {types.map((t) => (
          <li key={t.id} className="px-4 py-2.5">
            {editing === t.id ? (
              <TypeForm type={t} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className={t.isActive ? undefined : "opacity-50"}>
                  <span className="font-semibold">{t.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {DOC_CATEGORY_LABEL[t.category] ?? t.category}
                    {t.required ? " · needed from all" : " · when asked"}
                    {t.renewable && " · renewable"}
                    {!t.isActive && " · not in use"}
                  </span>
                </div>
                <Button size="sm" variant="ghost" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t.id)}>
                  <Pencil />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <TypeForm />
    </div>
  );
}
