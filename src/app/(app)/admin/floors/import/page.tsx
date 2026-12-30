import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FloorImportForm } from "@/components/floors/import-form";

export const metadata: Metadata = { title: "Import floors and seats" };

const COLUMNS: [string, string][] = [
  ["Sub Unit Name", "The seat, cabin or room name, e.g. DBW_01, Board Room. Required."],
  ["Unit Name", "The group it belongs to, e.g. DB_Workstations. Required."],
  ["Floor Name", "GF, FF, 2nd Floor … Levels are worked out from the name. Required."],
  ["Building Name", "Block A, Continuum Building … Required."],
  ["Sub-Unit Type", "Dedicated Desk, Cabin or Shared Resource (meeting/board room)."],
  ["Sub-Unit Inventory Type", "Matched to a seat plan of the same name, which sets the rent."],
  ["Active", "Yes or No."],
  ["Workstation", "People it seats (cabin size, room capacity)."],
  ["Carpet Area", "Optional, in sq ft."],
  ["Tag Tenants", "Optional: the startup sitting there (see the tick box)."],
  ["Description", "Optional."],
];

export default async function ImportFloorsPage() {
  const supabase = await createClient();
  const { data: properties } = await supabase.from("properties").select("id, name").order("created_at");
  return (
    <>
      <Link href="/admin/floors" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Floors &amp; seats
      </Link>
      <PageHeader
        title="Import floors and seats"
        description="Bring in buildings, floors, units and seats from Excel in one go."
        actions={
          <Button asChild variant="outline">
            <a href="/admin/floors/import/template">
              <Download /> Download template
            </a>
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="border-t-4 border-t-primary">
          <CardHeader>
            <CardTitle>Upload</CardTitle>
            <CardDescription>
              Upload the <b>Sub-Units</b> listing exported from your current software as it is, or our template. You can add the <b>Units</b>{" "}
              listing too, for unit colours and descriptions. Running it again updates by name; seat positions on the plan are kept.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FloorImportForm properties={properties ?? []} today={todayIST()} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Columns read</CardTitle>
            <CardDescription>Other columns are ignored. Headings can be in any order.</CardDescription>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Column</TableHead>
                <TableHead>Meaning</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {COLUMNS.map(([c, m]) => (
                <TableRow key={c}>
                  <TableCell className="font-semibold whitespace-nowrap">{c}</TableCell>
                  <TableCell className="text-muted-foreground">{m}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  );
}
