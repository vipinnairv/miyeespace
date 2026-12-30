import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DocItem } from "@/lib/documents";

/** Every active document type, with this startup's status and files (RLS decides what the caller sees). */
export async function loadDocItems(startupId: string, userId: string): Promise<DocItem[]> {
  const supabase = await createClient();
  const [{ data: types }, { data: docs }, { data: files }] = await Promise.all([
    supabase.from("document_types").select("*").eq("is_active", true).order("sort_order").order("name"),
    supabase.from("startup_documents").select("*").eq("startup_id", startupId),
    supabase
      .from("document_files")
      .select("id, startup_document_id, file_name, size_bytes, created_at, uploaded_by")
      .eq("startup_id", startupId)
      .order("created_at"),
  ]);
  return (types ?? []).map((t) => {
    const doc = (docs ?? []).find((d) => d.document_type_id === t.id) ?? null;
    return {
      typeId: t.id,
      name: t.name,
      category: t.category,
      required: t.required,
      renewable: t.renewable,
      doc: doc && {
        applicable: doc.applicable,
        expectedDate: doc.expected_date,
        validUntil: doc.valid_until,
        verifiedAt: doc.verified_at,
        note: doc.note,
      },
      files: doc
        ? (files ?? [])
            .filter((f) => f.startup_document_id === doc.id)
            .map((f) => ({ id: f.id, name: f.file_name, size: f.size_bytes, createdAt: f.created_at, mine: f.uploaded_by === userId }))
        : [],
    };
  });
}

/** Document items for every startup of the organisation (admin overview). */
export async function loadAllDocItems() {
  const supabase = await createClient();
  const [{ data: startups }, { data: types }, { data: docs }, { data: files }] = await Promise.all([
    supabase.from("startups").select("id, name, tenant_status").neq("tenant_status", "EXITED").order("name"),
    supabase.from("document_types").select("*").eq("is_active", true).order("sort_order").order("name"),
    supabase.from("startup_documents").select("*"),
    supabase.from("document_files").select("id, startup_document_id, file_name, size_bytes, created_at"),
  ]);
  const filesByDoc = new Map<string, NonNullable<typeof files>>();
  for (const f of files ?? []) filesByDoc.set(f.startup_document_id, [...(filesByDoc.get(f.startup_document_id) ?? []), f]);
  return {
    types: types ?? [],
    startups: (startups ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      items: (types ?? []).map((t): DocItem => {
        const doc = (docs ?? []).find((d) => d.startup_id === s.id && d.document_type_id === t.id) ?? null;
        return {
          typeId: t.id,
          name: t.name,
          category: t.category,
          required: t.required,
          renewable: t.renewable,
          doc: doc && {
            applicable: doc.applicable,
            expectedDate: doc.expected_date,
            validUntil: doc.valid_until,
            verifiedAt: doc.verified_at,
            note: doc.note,
          },
          files: doc
            ? (filesByDoc.get(doc.id) ?? []).map((f) => ({ id: f.id, name: f.file_name, size: f.size_bytes, createdAt: f.created_at, mine: false }))
            : [],
        };
      }),
    })),
  };
}
