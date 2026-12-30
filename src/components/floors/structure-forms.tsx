"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { deleteFloorOrBuilding, saveBuilding, saveFloor } from "@/lib/actions/floors";
import type { SaveState } from "@/lib/actions/startups";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

export function AddBuildingForm({ properties }: { properties: { id: string; name: string }[] }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveBuilding, { ok: null });
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => formRef.current?.reset());
  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
      {properties.length > 1 ? (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Property
          <Select name="propertyId" required defaultValue={properties[0]?.id}>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </label>
      ) : (
        <input type="hidden" name="propertyId" value={properties[0]?.id ?? ""} />
      )}
      <label className={`flex flex-col gap-1.5 text-sm font-semibold ${properties.length > 1 ? "" : "sm:col-span-2"}`}>
        Building or wing name
        <Input name="name" required maxLength={80} placeholder="e.g. Block A, Continuum Building, Tower 2" />
      </label>
      <Button type="submit" disabled={pending}>
        <Plus /> {pending ? "Adding…" : "Add building"}
      </Button>
    </form>
  );
}

export function AddFloorForm({ buildingId, nextLevel }: { buildingId: string; nextLevel: number }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveFloor, { ok: null });
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => formRef.current?.reset());
  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="buildingId" value={buildingId} />
      <label className="flex min-w-32 flex-1 flex-col gap-1 text-xs font-semibold text-muted-foreground">
        New floor
        <Input name="name" required maxLength={40} placeholder="e.g. GF, FF, 2nd Floor" className="h-8" />
      </label>
      <label className="flex w-20 flex-col gap-1 text-xs font-semibold text-muted-foreground" title="0 = ground, 1 = first, -1 = basement">
        Level
        <Input name="level" type="number" min={-10} max={200} defaultValue={nextLevel} className="h-8" />
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        <Plus /> {pending ? "Adding…" : "Add floor"}
      </Button>
    </form>
  );
}

/** Rename or remove a building or floor. */
export function StructureActions({
  kind,
  id,
  name,
  buildingId,
  level,
  redirectTo,
}: {
  kind: "building" | "floor";
  id: string;
  name: string;
  buildingId?: string;
  level?: number;
  redirectTo?: string;
}) {
  const [busy, start] = useTransition();
  const router = useRouter();
  const rename = () => {
    const next = prompt(`New name for ${name}:`, name)?.trim();
    if (!next || next === name) return;
    const fd = new FormData();
    fd.set("id", id);
    fd.set("name", next);
    if (kind === "floor") {
      fd.set("buildingId", buildingId ?? "");
      fd.set("level", String(level ?? 0));
    } else fd.set("propertyId", "00000000-0000-4000-8000-000000000000");
    start(async () => {
      const r = kind === "floor" ? await saveFloor({ ok: null }, fd) : await saveBuilding({ ok: null }, fd);
      if (r.ok) toast.success(r.message);
      else if (r.ok === false) toast.error(r.message);
    });
  };
  const remove = () => {
    if (!confirm(`Remove ${name} and every ${kind === "building" ? "floor, unit and seat" : "unit and seat"} on it? This can't be undone.`)) return;
    start(async () => {
      const r = await deleteFloorOrBuilding(kind, id);
      if (r.ok) {
        toast.success(r.message);
        if (redirectTo) router.push(redirectTo);
      } else toast.error(r.message);
    });
  };
  return (
    <div className="flex gap-0.5">
      <Button size="sm" variant="ghost" disabled={busy} onClick={rename} aria-label={`Rename ${name}`} title="Rename">
        <Pencil />
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={remove} aria-label={`Remove ${name}`} title="Remove">
        <Trash2 />
      </Button>
    </div>
  );
}
