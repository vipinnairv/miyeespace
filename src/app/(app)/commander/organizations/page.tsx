import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgStats } from "@/lib/commander";
import { ORG_TYPE_LABEL, type OrgType } from "@/lib/domain";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Organisations" };

export default async function OrganizationsPage() {
  const supabase = await createClient();
  const [{ data: orgs }, stats] = await Promise.all([
    supabase.from("organizations").select("id, name, slug, org_type, city, is_active").order("name"),
    getOrgStats(),
  ]);

  return (
    <>
      <PageHeader
        title="Organisations"
        description="Incubators, co-working spaces and campuses using MiyeeSpace."
        actions={
          <Button asChild>
            <Link href="/commander/organizations/new">
              <Plus /> New organisation
            </Link>
          </Button>
        }
      />
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Organisation</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Link</TableHead>
              <TableHead className="text-right">Startups</TableHead>
              <TableHead className="text-right">People</TableHead>
              <TableHead className="text-right">Rooms</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(orgs ?? []).map((o) => {
              const s = stats.get(o.id);
              return (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link href={`/commander/organizations/${o.id}`} className="font-semibold text-primary hover:underline">
                      {o.name}
                    </Link>
                    {o.city && <div className="text-xs text-muted-foreground">{o.city}</div>}
                  </TableCell>
                  <TableCell>{ORG_TYPE_LABEL[o.org_type as OrgType]}</TableCell>
                  <TableCell className="text-muted-foreground">/o/{o.slug}</TableCell>
                  <TableCell className="text-right tabular-nums">{s?.startups ?? 0}</TableCell>
                  <TableCell className="text-right tabular-nums">{s?.people ?? 0}</TableCell>
                  <TableCell className="text-right tabular-nums">{s?.spaces ?? 0}</TableCell>
                  <TableCell>{o.is_active ? <Badge variant="success">active</Badge> : <Badge variant="muted">paused</Badge>}</TableCell>
                </TableRow>
              );
            })}
            {!orgs?.length && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No organisations yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
