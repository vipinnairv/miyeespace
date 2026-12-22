import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL } from "@/lib/domain";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { SpaceForm } from "@/components/spaces/space-form";

export default async function EditSpacePage({ params }: { params: Promise<{ spaceId: string }> }) {
  const { spaceId } = await params;
  const supabase = await createClient();
  const [{ data: space }, { data: properties }] = await Promise.all([
    supabase.from("spaces").select("*").eq("id", spaceId).maybeSingle(),
    supabase.from("properties").select("id, name, credit_value").order("created_at"),
  ]);
  if (!space) notFound();
  return (
    <>
      <Link href="/admin/spaces" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Space inventory
      </Link>
      <PageHeader title={space.name} description={CATEGORY_LABEL[space.category]} />
      <Card className="max-w-2xl">
        <CardContent className="pt-5">
          <SpaceForm space={space} properties={properties ?? []} />
        </CardContent>
      </Card>
    </>
  );
}
