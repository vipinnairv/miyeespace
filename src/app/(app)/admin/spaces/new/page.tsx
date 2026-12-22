import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { SpaceForm } from "@/components/spaces/space-form";

export const metadata: Metadata = { title: "Add space" };

export default async function NewSpacePage() {
  const supabase = await createClient();
  const { data: properties } = await supabase.from("properties").select("id, name, credit_value").order("created_at");
  return (
    <>
      <Link href="/admin/spaces" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Space inventory
      </Link>
      <PageHeader title="Add space" />
      <Card className="max-w-2xl">
        <CardContent className="pt-5">
          <SpaceForm properties={properties ?? []} />
        </CardContent>
      </Card>
    </>
  );
}
