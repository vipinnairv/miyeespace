import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL } from "@/lib/domain";
import { creditsLabel } from "@/lib/utils";
import { formatRupees } from "@/lib/billing";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Space inventory" };

export default async function SpaceInventoryPage() {
  const supabase = await createClient();
  const [{ data: spaces }, { data: allocations }] = await Promise.all([
    supabase.from("spaces").select("*, property:properties(name, credit_value)").order("category").order("name"),
    supabase.from("startups").select("id, name, cabin_assigned").not("cabin_assigned", "is", null),
  ]);
  const allocatedTo = new Map((allocations ?? []).map((a) => [a.cabin_assigned, a]));
  const onDemand = (spaces ?? []).filter((s) => s.is_bookable);
  const longTerm = (spaces ?? []).filter((s) => !s.is_bookable);

  const status = (active: boolean) =>
    active ? <Badge variant="success">Open</Badge> : <Badge variant="muted">Closed</Badge>;

  return (
    <>
      <PageHeader
        title="Space inventory"
        description="Rooms startups book by the hour, with prices from each property's credit value."
        actions={
          <Button asChild>
            <Link href="/admin/spaces/new">
              <Plus /> Add space
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>On-demand spaces</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Space</TableHead>
              <TableHead>Property</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Seats</TableHead>
              <TableHead className="text-right">Cost</TableHead>
              <TableHead className="text-right">Outside rate</TableHead>
              <TableHead>Approval</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {onDemand.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <Link href={`/admin/spaces/${s.id}`} className="font-semibold text-primary hover:underline">
                    {s.name}
                  </Link>
                </TableCell>
                <TableCell>{s.property?.name}</TableCell>
                <TableCell>{CATEGORY_LABEL[s.category]}</TableCell>
                <TableCell className="text-right tabular-nums">{s.capacity}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {creditsLabel(s.hourly_credit_cost)}/hr
                  <div className="text-xs text-muted-foreground">
                    {formatRupees(Number(s.hourly_credit_cost) * Number(s.property?.credit_value ?? 0))}/hr
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {s.external_hourly_rate === null ? <span className="text-muted-foreground">—</span> : `${formatRupees(Number(s.external_hourly_rate))}/hr`}
                </TableCell>
                <TableCell>{s.requires_approval ? <Badge variant="accent">Required</Badge> : <Badge variant="muted">Instant</Badge>}</TableCell>
                <TableCell>{status(s.is_active)}</TableCell>
                <TableCell>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/spaces/${s.id}`}>
                      <CalendarDays /> Schedule
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Long-term workspaces</CardTitle>
        </CardHeader>
        {longTerm.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workspace</TableHead>
                <TableHead>Property</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Seats</TableHead>
                <TableHead>Allocated to</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {longTerm.map((s) => {
                const owner = allocatedTo.get(s.id);
                return (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link href={`/admin/spaces/${s.id}`} className="font-semibold text-primary hover:underline">
                        {s.name}
                      </Link>
                    </TableCell>
                    <TableCell>{s.property?.name}</TableCell>
                    <TableCell>{CATEGORY_LABEL[s.category]}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.capacity}</TableCell>
                    <TableCell>
                      {owner ? (
                        <Link href={`/admin/startups/${owner.id}`} className="hover:underline">
                          {owner.name}
                        </Link>
                      ) : (
                        <Badge variant="default">Available</Badge>
                      )}
                    </TableCell>
                    <TableCell>{status(s.is_active)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted-foreground">
            No workstations, cubicles or cabins yet. Add them here, then allocate them from a startup&apos;s page.
          </p>
        )}
      </Card>
    </>
  );
}
