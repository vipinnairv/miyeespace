import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { describeRule } from "@/lib/credit-rules";
import { formatRupees } from "@/lib/billing";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PropertyForm } from "@/components/properties/property-form";

export const metadata: Metadata = { title: "Properties & pricing" };

export default async function PropertiesPage() {
  const supabase = await createClient();
  const [{ data: properties }, { data: spaces }, { data: plans }] = await Promise.all([
    supabase.from("properties").select("*").order("created_at"),
    supabase.from("spaces").select("property_id"),
    supabase.from("seat_plans").select("property_id, seats"),
  ]);
  const count = (rows: { property_id: string }[] | null, id: string) => (rows ?? []).filter((r) => r.property_id === id).length;

  return (
    <>
      <PageHeader
        title="Properties & pricing"
        description="Each building has its own credit value, free-credit rule and seat plans for monthly rent."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {(properties ?? []).map((p) => (
          <Link key={p.id} href={`/admin/properties/${p.id}`} className="group rounded-lg">
            <Card className="flex h-full flex-col transition-shadow group-hover:border-primary/40 group-hover:shadow-md">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Building className="size-4 text-primary" /> {p.name}
                  </CardTitle>
                  {!p.is_active && <Badge variant="muted">Not in use</Badge>}
                </div>
                {p.address && <CardDescription>{p.address}</CardDescription>}
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-2 text-sm">
                <div>
                  <span className="font-semibold">{formatRupees(Number(p.credit_value))}</span>{" "}
                  <span className="text-muted-foreground">per credit</span>
                </div>
                <div className="text-muted-foreground">Free credits: {describeRule(p)}</div>
                <div className="mt-auto flex items-center justify-between pt-2 text-muted-foreground">
                  <span>
                    {count(spaces, p.id)} rooms · {count(plans, p.id)} seat plans
                  </span>
                  <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-0.5" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Add a property</CardTitle>
        </CardHeader>
        <CardContent>
          <PropertyForm />
        </CardContent>
      </Card>
    </>
  );
}
