"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { DEMO } from "@/lib/demo/config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyError } from "@/lib/errors";
import { readForm } from "@/lib/form";
import type { ActionResult } from "@/lib/actions/bookings";
import type { SaveState } from "@/lib/actions/startups";

const BUCKET = "tenant-documents";
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = ["pdf", "png", "jpg", "jpeg", "webp", "doc", "docx", "xls", "xlsx", "csv", "ppt", "pptx", "zip", "dwg", "dxf"];

const isId = (v: unknown): v is string => z.uuid().safeParse(v).success;
const fail = (message: string): SaveState => ({ ok: false, message });

/** Admin of the organisation, or the startup's own founder. */
async function canManage(startupId: string) {
  const caller = await getProfile();
  if (!caller?.is_active || !caller.org_id) return null;
  if (caller.role === "ADMIN") return { caller, admin: true };
  if (caller.role === "FOUNDER" && caller.startup_id === startupId) return { caller, admin: false };
  return null;
}

function pathsToRevalidate(startupId: string) {
  revalidatePath(`/admin/startups/${startupId}`);
  revalidatePath("/admin/documents");
  revalidatePath("/documents");
}

/** Upload one or more files against a document type for a startup. */
export async function uploadDocuments(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (inDemo(await getProfile())) return fail(DEMO_BLOCKED);
  const startupId = formData.get("startupId");
  const typeId = formData.get("documentTypeId");
  if (!isId(startupId) || !isId(typeId)) return fail("Choose the document.");
  const who = await canManage(startupId);
  if (!who) return fail("Only admins and the startup's founder can upload documents.");

  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return fail("Choose a file to upload.");
  if (files.length > 10) return fail("Upload up to 10 files at a time.");
  for (const file of files) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXT.includes(ext)) return fail(`${file.name}: use PDF, an image, Word, Excel, PowerPoint, CAD or ZIP.`);
    if (file.size > MAX_BYTES) return fail(`${file.name} is over 10 MB.`);
  }

  const supabase = await createClient();
  const { data: type } = await supabase.from("document_types").select("id, name").eq("id", typeId).maybeSingle();
  if (!type) return fail("Unknown document type.");

  // The checklist row for this document, made on first upload.
  let { data: doc } = await supabase
    .from("startup_documents")
    .select("id, org_id, verified_at")
    .eq("startup_id", startupId)
    .eq("document_type_id", typeId)
    .maybeSingle();
  if (!doc) {
    const { data, error } = await supabase
      .from("startup_documents")
      .insert({ org_id: who.caller.org_id!, startup_id: startupId, document_type_id: typeId })
      .select("id, org_id, verified_at")
      .single();
    if (error || !data) return fail(friendlyError(error));
    doc = data;
  }
  if (doc.verified_at && !who.admin) return fail("This document is already verified. Ask the incubator team to change it.");

  const storage = createAdminClient().storage.from(BUCKET);
  let saved = 0;
  for (const file of files) {
    const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120);
    const path = `${doc.org_id}/${startupId}/${doc.id}/${crypto.randomUUID()}-${safeName}`;
    const { error: upErr } = await storage.upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (upErr) return fail(saved ? `Uploaded ${saved}; then the upload failed. Try again.` : "The upload failed. Try again.");
    const { error } = await supabase.from("document_files").insert({
      org_id: doc.org_id,
      startup_id: startupId,
      startup_document_id: doc.id,
      path,
      file_name: file.name.slice(0, 200),
      mime_type: file.type || null,
      size_bytes: file.size,
      uploaded_by: who.caller.id,
    });
    if (error) {
      await storage.remove([path]);
      return fail(friendlyError(error));
    }
    saved += 1;
  }
  pathsToRevalidate(startupId);
  return { ok: true, message: `${type.name}: ${saved} file${saved === 1 ? "" : "s"} uploaded.` };
}

export async function deleteDocumentFile(fileId: string): Promise<ActionResult> {
  if (!isId(fileId)) return { ok: false, message: "Unknown file." };
  if (inDemo(await getProfile())) return { ok: false, message: DEMO_BLOCKED };
  const supabase = await createClient();
  const { data, error } = await supabase.from("document_files").delete().eq("id", fileId).select("path, startup_id");
  if (error) return { ok: false, message: friendlyError(error) };
  const row = data?.[0];
  if (!row) return { ok: false, message: "You can't remove this file (it may already be verified)." };
  await createAdminClient().storage.from(BUCKET).remove([row.path]);
  pathsToRevalidate(row.startup_id);
  return { ok: true, message: "File removed." };
}

/** A short-lived link to a file the caller may see (RLS decides). */
export async function documentLink(fileId: string): Promise<{ ok: boolean; url?: string; message?: string }> {
  if (!isId(fileId)) return { ok: false, message: "Unknown file." };
  const supabase = await createClient();
  const { data: file } = await supabase.from("document_files").select("path, file_name").eq("id", fileId).maybeSingle();
  if (!file) return { ok: false, message: "File not found." };
  const { data, error } = await createAdminClient()
    .storage.from(BUCKET)
    // Demo files all open the one sample PDF.
    .createSignedUrl(file.path.startsWith("demo/") ? DEMO.sampleDocument : file.path, 120, { download: file.file_name });
  if (error || !data) return { ok: false, message: "Couldn't open the file. Try again." };
  return { ok: true, url: data.signedUrl };
}

/** Admin: applicable, expected date, validity and note for one document of a startup. */
export async function saveDocumentStatus(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return fail("Admins only.");
  const startupId = formData.get("startupId");
  const typeId = formData.get("documentTypeId");
  if (!isId(startupId) || !isId(typeId)) return fail("Choose the document.");
  const f = readForm(formData);
  const row = {
    org_id: caller.org_id,
    startup_id: startupId,
    document_type_id: typeId,
    applicable: f.tick("applicable"),
    expected_date: f.date("expectedDate", "Expected by"),
    valid_until: f.date("validUntil", "Valid until"),
    note: f.text("note", 300),
  };
  if (f.errors.length) return fail(f.errors[0]!.message);
  const supabase = await createClient();
  const { error } = await supabase.from("startup_documents").upsert(row, { onConflict: "startup_id,document_type_id" });
  if (error) return fail(friendlyError(error));
  pathsToRevalidate(startupId);
  return { ok: true, message: "Saved." };
}

/** Admin: mark a startup's document verified (or undo). */
export async function verifyDocument(startupId: string, typeId: string, verified: boolean): Promise<ActionResult> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return { ok: false, message: "Admins only." };
  if (!isId(startupId) || !isId(typeId)) return { ok: false, message: "Choose the document." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("startup_documents")
    .upsert(
      {
        org_id: caller.org_id,
        startup_id: startupId,
        document_type_id: typeId,
        verified_at: verified ? new Date().toISOString() : null,
        verified_by: verified ? caller.id : null,
      },
      { onConflict: "startup_id,document_type_id" },
    )
    .select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (verified && data?.[0]) {
    const { count } = await supabase
      .from("document_files")
      .select("id", { count: "exact", head: true })
      .eq("startup_document_id", data[0].id);
    if (!count) {
      await supabase.from("startup_documents").update({ verified_at: null, verified_by: null }).eq("id", data[0].id);
      return { ok: false, message: "Upload the document before verifying it." };
    }
  }
  pathsToRevalidate(startupId);
  return { ok: true, message: verified ? "Verified." : "Verification removed." };
}

// ---------------------------------------------------------------------------
// Document types (admin settings)
// ---------------------------------------------------------------------------

export async function saveDocumentType(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return fail("Admins only.");
  const f = readForm(formData);
  const id = formData.get("id");
  const name = f.text("name", 80);
  const category = f.raw("category") || "KYC";
  if (!name || name.length < 2) return fail("Name the document.");
  if (!["KYC", "LEGAL", "INCUBATION", "OTHER"].includes(category)) return fail("Pick a category.");
  const row = {
    name,
    category,
    required: f.tick("required"),
    renewable: f.tick("renewable"),
    is_active: id ? f.tick("isActive") : true,
  };
  const supabase = await createClient();
  const { error } = isId(id)
    ? await supabase.from("document_types").update(row).eq("id", id)
    : await supabase.from("document_types").insert({ ...row, org_id: caller.org_id, sort_order: 100 });
  if (error) return fail(error.code === "23505" ? "A document with that name already exists." : friendlyError(error));
  revalidatePath("/admin/documents");
  return { ok: true, message: isId(id) ? "Document type saved." : `${name} added to every startup's checklist.` };
}
