import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrigin } from "@/lib/org";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { OrgCreateForm, type OrgPrefill } from "@/components/orgs/org-create-form";

export const metadata: Metadata = { title: "New organisation" };

export default async function NewOrganizationPage({ searchParams }: { searchParams: Promise<{ enquiry?: string }> }) {
  const { enquiry } = await searchParams;
  let prefill: OrgPrefill = {};
  if (enquiry && z.uuid().safeParse(enquiry).success) {
    const supabase = await createClient();
    const { data: e } = await supabase.from("enquiries").select("*").eq("id", enquiry).maybeSingle();
    if (e) {
      prefill = {
        enquiryId: e.id,
        name: e.org_name,
        orgType: e.org_type,
        city: e.city,
        website: e.website,
        contactEmail: e.email,
        contactPhone: e.phone,
        adminName: e.contact_name,
        adminEmail: e.email,
      };
    }
  }
  return (
    <>
      <Link href="/commander/organizations" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Organisations
      </Link>
      <PageHeader
        title="New organisation"
        description={prefill.enquiryId ? "Filled in from their enquiry. Check and adjust before creating." : "Onboard an incubator, co-working space or campus."}
      />
      <Card className="max-w-3xl">
        <CardContent className="pt-5">
          <OrgCreateForm prefill={prefill} origin={await getOrigin()} />
        </CardContent>
      </Card>
    </>
  );
}
