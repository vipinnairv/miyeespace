import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ORG_TYPE_LABEL, type OrgType } from "@/lib/domain";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { EnquiryStatus } from "@/components/orgs/enquiry-status";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Enquiries" };

export default async function EnquiriesPage() {
  const supabase = await createClient();
  const { data: enquiries } = await supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(300);

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Requests from the public “Request access” form. Create an organisation from one to onboard them."
      />
      {enquiries?.length ? (
        <div className="flex flex-col gap-4">
          {enquiries.map((e) => (
            <Card key={e.id} className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:justify-between">
              <div className="flex min-w-0 flex-col gap-1.5 text-sm">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-base font-bold">{e.org_name}</span>
                  <span className="text-muted-foreground">
                    {ORG_TYPE_LABEL[e.org_type as OrgType]}
                    {e.city && ` · ${e.city}`} · {formatDate(e.created_at)}
                  </span>
                </div>
                <div>
                  <span className="font-semibold">{e.startups_count ?? "?"}</span> startups ·{" "}
                  <span className="font-semibold">{e.staff_count ?? "?"}</span> staff ·{" "}
                  <span className="font-semibold">{e.rooms_count ?? "?"}</span> rooms
                </div>
                <div>
                  {e.contact_name}
                  {e.designation && `, ${e.designation}`} ·{" "}
                  <a href={`mailto:${e.email}`} className="text-primary hover:underline">{e.email}</a>
                  {e.phone && ` · ${e.phone}`}
                </div>
                {e.website && (
                  <a href={e.website.startsWith("http") ? e.website : `https://${e.website}`} target="_blank" rel="noopener noreferrer" className="w-fit text-primary hover:underline">
                    {e.website}
                  </a>
                )}
                {e.message && <p className="mt-1 whitespace-pre-line text-muted-foreground">{e.message}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2 md:flex-col md:items-end">
                <EnquiryStatus id={e.id} status={e.status} />
                {e.organization_id ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/commander/organizations/${e.organization_id}`}>Open organisation</Link>
                  </Button>
                ) : (
                  e.status !== "DECLINED" && (
                    <Button asChild size="sm">
                      <Link href={`/commander/organizations/new?enquiry=${e.id}`}>Create organisation</Link>
                    </Button>
                  )
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-10 text-center text-muted-foreground">
          No enquiries yet. Share the Request access page with incubators and co-working spaces.
        </Card>
      )}
    </>
  );
}
