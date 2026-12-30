import type { Metadata } from "next";
import { Building2, Download, DoorOpen, ReceiptText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataImportForm } from "@/components/imports/data-import-form";

export const metadata: Metadata = { title: "Import from Excel" };

function Template({ kind }: { kind: string }) {
  return (
    <Button asChild variant="ghost" size="sm">
      <a href={`/admin/import/template?kind=${kind}`} download>
        <Download /> Template
      </a>
    </Button>
  );
}

export default async function DataImportPage() {
  const supabase = await createClient();
  const { data: properties } = await supabase.from("properties").select("id, name").eq("is_active", true).order("created_at");
  return (
    <>
      <PageHeader
        title="Import from Excel"
        description="Bring data over from your old workspace software. Export the listing there as Excel and upload it as it is: the columns are matched by name. Start with “Check only” to see what would change. Files are read and discarded; only the matched fields are saved."
      />
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="size-5 text-violet-600" /> Tenant (startup) master
            </CardTitle>
            <CardDescription>
              Legal name, alias, PAN, TAN, CIN, contact number and the collection and accounting contacts. Matched by the
              old system&apos;s ID, the company code or the name. Import startups first (Startups → Import) or tick
              &ldquo;Create&rdquo;.
            </CardDescription>
          </div>
          <Template kind="tenants" />
        </CardHeader>
        <CardContent>
          <DataImportForm kind="tenants" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <DoorOpen className="size-5 text-teal-600" /> Meeting room settings
            </CardTitle>
            <CardDescription>
              Internal rate (₹ an hour for startups, turned into credits at the property&apos;s credit value), external
              rate, internal / external visibility (Public or Private) and calendar colour. Matched by room name.
            </CardDescription>
          </div>
          <Template kind="rooms" />
        </CardHeader>
        <CardContent>
          <DataImportForm kind="rooms" properties={properties ?? []} />
        </CardContent>
      </Card>
      <Card id="consumption">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ReceiptText className="size-5 text-amber-600" /> Consumption
            </CardTitle>
            <CardDescription>
              One-time charges by month (startup and user wise). Matched to startups by tenant code or name. Each row keeps
              its system ID, so the same file can be imported again without doubling. Then make consumption invoices for
              the month.
            </CardDescription>
          </div>
          <Template kind="consumption" />
        </CardHeader>
        <CardContent>
          <DataImportForm kind="consumption" />
        </CardContent>
      </Card>
    </>
  );
}
