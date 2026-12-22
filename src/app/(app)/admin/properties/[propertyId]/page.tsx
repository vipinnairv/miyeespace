import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { describeRule } from "@/lib/credit-rules";
import { todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PropertyForm } from "@/components/properties/property-form";
import { AddSeatPlanForm, SeatPlanRow } from "@/components/properties/seat-plans";

export default async function PropertyPage({ params }: { params: Promise<{ propertyId: string }> }) {
  const { propertyId } = await params;
  const supabase = await createClient();
  const { data: property } = await supabase.from("properties").select("*").eq("id", propertyId).maybeSingle();
  if (!property) notFound();

  const today = todayIST();
  const [{ data: plans }, { data: allotments }] = await Promise.all([
    supabase.from("seat_plans").select("*").eq("property_id", property.id).order("seats").order("name"),
    supabase
      .from("allotments")
      .select("seat_plan_id, quantity")
      .lte("start_date", today)
      .or(`end_date.is.null,end_date.gte.${today}`),
  ]);
  const allotted = (planId: string) =>
    (allotments ?? []).filter((a) => a.seat_plan_id === planId).reduce((s, a) => s + a.quantity, 0);

  return (
    <>
      <Link href="/admin/properties" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Properties
      </Link>
      <PageHeader title={property.name} description={`Free credits: ${describeRule(property)}`} />

      <Card>
        <CardHeader>
          <CardTitle>Seat plans</CardTitle>
          <CardDescription>
            What startups rent here each month. Allot them from a startup&apos;s page; the rent goes on the monthly
            contracted invoice, and the seats decide the startup&apos;s free meeting-room credits.
          </CardDescription>
        </CardHeader>
        {(plans ?? []).length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead className="text-right">Seats</TableHead>
                <TableHead className="text-right">Per month</TableHead>
                <TableHead className="text-right">Allotted now</TableHead>
                <TableHead className="text-right">Units in building</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(plans ?? []).map((p) => (
                <SeatPlanRow key={p.id} plan={p} allotted={allotted(p.id)} />
              ))}
            </TableBody>
          </Table>
        )}
        <CardContent className="mt-2 border-t pt-5">
          <AddSeatPlanForm propertyId={property.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Property details</CardTitle>
        </CardHeader>
        <CardContent>
          <PropertyForm property={property} />
        </CardContent>
      </Card>
    </>
  );
}
