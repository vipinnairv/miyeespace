"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { BadgeCheck, Download, FileUp, Settings2, Trash2 } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { deleteDocumentFile, documentLink, saveDocumentStatus, uploadDocuments, verifyDocument } from "@/lib/actions/documents";
import type { SaveState } from "@/lib/actions/startups";
import { DOC_CATEGORY_LABEL, docStatus, type DocItem, DOC_STATUS_LABEL } from "@/lib/documents";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const dmy = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}`;
const size = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const VARIANT = {
  VERIFIED: "success",
  UPLOADED: "default",
  EXPIRING: "accent",
  EXPIRED: "danger",
  OVERDUE: "danger",
  MISSING: "accent",
  OPTIONAL: "muted",
  NOT_APPLICABLE: "muted",
} as const;

function UploadForm({ startupId, typeId, disabled }: { startupId: string; typeId: string; disabled?: boolean }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(uploadDocuments, { ok: null });
  const form = useRef<HTMLFormElement>(null);
  useToastResult(state, () => form.current?.reset());
  return (
    <form ref={form} onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="startupId" value={startupId} />
      <input type="hidden" name="documentTypeId" value={typeId} />
      <input
        name="files"
        type="file"
        multiple
        required
        disabled={disabled}
        aria-label="Choose files"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.zip,.dwg,.dxf"
        className="max-w-56 text-xs file:mr-2 file:rounded file:border-0 file:bg-primary-soft file:px-2 file:py-1 file:text-xs file:font-semibold file:text-primary"
      />
      <Button size="sm" variant="outline" type="submit" disabled={pending || disabled}>
        <FileUp /> {pending ? "Uploading…" : "Upload"}
      </Button>
    </form>
  );
}

function StatusForm({ startupId, item, onDone }: { startupId: string; item: DocItem; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction<SaveState>(saveDocumentStatus, { ok: null });
  useToastResult(state, onDone);
  const d = item.doc;
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-md bg-muted/40 p-3 sm:grid-cols-4">
      <input type="hidden" name="startupId" value={startupId} />
      <input type="hidden" name="documentTypeId" value={item.typeId} />
      <label className="flex items-center gap-2 text-sm sm:col-span-4">
        <input type="checkbox" name="applicable" defaultChecked={d ? d.applicable : item.required} className="size-4 accent-primary" />
        <span className="font-semibold">Needed from this startup</span>
      </label>
      <Field id={`exp-${item.typeId}`} label="Expected by">
        <Input id={`exp-${item.typeId}`} name="expectedDate" type="date" defaultValue={d?.expectedDate ?? ""} />
      </Field>
      {item.renewable && (
        <Field id={`valid-${item.typeId}`} label="Valid until">
          <Input id={`valid-${item.typeId}`} name="validUntil" type="date" defaultValue={d?.validUntil ?? ""} />
        </Field>
      )}
      <Field id={`note-${item.typeId}`} label="Note" className={item.renewable ? "sm:col-span-2" : "sm:col-span-3"}>
        <Input id={`note-${item.typeId}`} name="note" maxLength={300} defaultValue={d?.note ?? ""} />
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-4">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

export function DocumentChecklist({
  startupId,
  items,
  today,
  isAdmin,
}: {
  startupId: string;
  items: DocItem[];
  today: string;
  isAdmin: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  const open = (fileId: string) =>
    start(async () => {
      const r = await documentLink(fileId);
      if (r.ok && r.url) window.location.assign(r.url);
      else toast.error(r.message ?? "Couldn't open the file.");
    });

  const counts = items.reduce<Record<string, number>>((acc, i) => {
    const s = docStatus(i, today);
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {});
  const needed = items.filter((i) => !["OPTIONAL", "NOT_APPLICABLE"].includes(docStatus(i, today))).length;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {counts.VERIFIED ?? 0} of {needed} needed documents verified
        {counts.UPLOADED ? ` · ${counts.UPLOADED} waiting for verification` : ""}
        {(counts.MISSING ?? 0) + (counts.OVERDUE ?? 0) ? ` · ${(counts.MISSING ?? 0) + (counts.OVERDUE ?? 0)} still to upload` : ""}
        {(counts.EXPIRED ?? 0) + (counts.EXPIRING ?? 0) ? ` · ${(counts.EXPIRED ?? 0) + (counts.EXPIRING ?? 0)} to renew` : ""}
      </p>
      <ul className="flex flex-col divide-y rounded-md border">
        {items.map((item) => {
          const status = docStatus(item, today);
          const verified = Boolean(item.doc?.verifiedAt);
          return (
            <li key={item.typeId} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{item.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {DOC_CATEGORY_LABEL[item.category] ?? item.category}
                    {item.renewable && " · renewable"}
                    {item.doc?.expectedDate && !item.files.length && ` · expected by ${dmy(item.doc.expectedDate)}`}
                    {item.doc?.validUntil && ` · valid until ${dmy(item.doc.validUntil)}`}
                    {item.doc?.note && ` · ${item.doc.note}`}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant={VARIANT[status]}>{DOC_STATUS_LABEL[status]}</Badge>
                  {isAdmin && (
                    <>
                      <Button
                        size="sm"
                        variant={verified ? "ghost" : "outline"}
                        disabled={busy || (!verified && !item.files.length)}
                        title={verified ? "Remove verification" : item.files.length ? "Mark verified" : "Upload first"}
                        onClick={() => run(() => verifyDocument(startupId, item.typeId, !verified))}
                      >
                        <BadgeCheck /> {verified ? "Unverify" : "Verify"}
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Settings for ${item.name}`} onClick={() => setEditing(editing === item.typeId ? null : item.typeId)}>
                        <Settings2 />
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {item.files.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {item.files.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 text-sm">
                      <button
                        type="button"
                        onClick={() => open(f.id)}
                        disabled={busy}
                        className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-primary hover:underline"
                      >
                        <Download className="size-3.5 shrink-0" /> <span className="truncate">{f.name}</span>
                      </button>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {size(f.size)} · {dmy(f.createdAt.slice(0, 10))}
                      </span>
                      {(isAdmin || (f.mine && !verified)) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          aria-label={`Remove ${f.name}`}
                          onClick={() => confirm(`Remove ${f.name}?`) && run(() => deleteDocumentFile(f.id))}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {status !== "NOT_APPLICABLE" && (isAdmin || !verified) && <UploadForm startupId={startupId} typeId={item.typeId} />}
              {editing === item.typeId && <StatusForm startupId={startupId} item={item} onDone={() => setEditing(null)} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
