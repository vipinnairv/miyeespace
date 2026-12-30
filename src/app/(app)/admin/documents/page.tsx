import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadAllDocItems } from "@/lib/document-queries";
import { docStatus, DOC_STATUS_LABEL, type DocStatus } from "@/lib/documents";
import { todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/credits/stat-card";
import { DocumentTypes } from "@/components/documents/type-form";

export const metadata: Metadata = { title: "Documents" };

const CELL: Record<DocStatus, string> = {
  VERIFIED: "bg-emerald-100 text-emerald-800",
  UPLOADED: "bg-sky-100 text-sky-800",
  EXPIRING: "bg-amber-100 text-amber-800",
  EXPIRED: "bg-rose-100 text-rose-800",
  OVERDUE: "bg-rose-100 text-rose-800",
  MISSING: "bg-amber-50 text-amber-800",
  OPTIONAL: "text-muted-foreground",
  NOT_APPLICABLE: "text-muted-foreground",
};
const SHORT: Record<DocStatus, string> = {
  VERIFIED: "✓",
  UPLOADED: "To verify",
  EXPIRING: "Renew",
  EXPIRED: "Expired",
  OVERDUE: "Overdue",
  MISSING: "Pending",
  OPTIONAL: "–",
  NOT_APPLICABLE: "n/a",
};

export default async function AdminDocumentsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const show = (await searchParams).show === "all" ? "all" : "action";
  const today = todayIST();
  const supabase = await createClient();
  const [{ types, startups }, { data: allTypes }] = await Promise.all([
    loadAllDocItems(),
    supabase.from("document_types").select("*").order("sort_order").order("name"),
  ]);

  const rows = startups.map((s) => {
    const statuses = s.items.map((i) => docStatus(i, today));
    return { ...s, statuses, open: statuses.filter((x) => ["UPLOADED", "EXPIRING", "EXPIRED", "OVERDUE", "MISSING"].includes(x)).length };
  });
  const total = (st: DocStatus[]) => rows.reduce((n, r) => n + r.statuses.filter((x) => st.includes(x)).length, 0);
  const listed = show === "all" ? rows : rows.filter((r) => r.open > 0);

  return (
    <>
      <PageHeader
        title="Documents"
        description="KYC, agreements and certificates for every startup. Founders upload from their Documents page; you verify here or on the startup's Documents tab."
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="To verify" value={total(["UPLOADED"])} hint="Uploaded, not yet checked" tone="primary" />
        <StatCard label="Pending" value={total(["MISSING", "OVERDUE"])} hint={`${total(["OVERDUE"])} past the expected date`} tone="accent" />
        <StatCard label="To renew" value={total(["EXPIRING", "EXPIRED"])} hint="Expired or within 30 days" />
        <StatCard label="Verified" value={total(["VERIFIED"])} hint={`${startups.length} active startups`} />
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{show === "all" ? "All startups" : "Startups with something to do"}</CardTitle>
            <CardDescription>Click a startup to upload, verify or mark a document not needed.</CardDescription>
          </div>
          <Link href={show === "all" ? "/admin/documents" : "/admin/documents?show=all"} className="text-sm font-semibold text-primary hover:underline">
            {show === "all" ? "Only those with something to do" : "Show all startups"}
          </Link>
        </CardHeader>
        {listed.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-card">Startup</TableHead>
                {types.map((t) => (
                  <TableHead key={t.id} className="text-center text-xs whitespace-normal">
                    {t.name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {listed.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="sticky left-0 bg-card">
                    <Link href={`/admin/startups/${r.id}?tab=documents`} className="font-semibold text-primary hover:underline">
                      {r.name}
                    </Link>
                    {r.open > 0 && <div className="text-xs text-muted-foreground">{r.open} open</div>}
                  </TableCell>
                  {r.statuses.map((st, i) => (
                    <TableCell key={types[i]!.id} className="text-center">
                      <span title={DOC_STATUS_LABEL[st]} className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${CELL[st]}`}>
                        {SHORT[st]}
                      </span>
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">Nothing to do: every needed document is uploaded and verified.</p>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Document types</CardTitle>
          <CardDescription>
            What you collect from startups. &ldquo;Needed from all&rdquo; puts it on every checklist; others appear as
            optional until you mark them needed for a startup. <Badge variant="muted">Renewable</Badge> ones get a
            valid-until date and a reminder 30 days before.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DocumentTypes
            types={(allTypes ?? []).map((t) => ({
              id: t.id,
              name: t.name,
              category: t.category,
              required: t.required,
              renewable: t.renewable,
              isActive: t.is_active,
            }))}
          />
        </CardContent>
      </Card>
    </>
  );
}
