import type { Metadata } from "next";
import { requireOrgRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AddPersonForm } from "@/components/team/add-person-form";
import { PeopleTable } from "@/components/team/people-table";

export const metadata: Metadata = { title: "People & access" };

/** The organisation's own admins and staff. Startup founders and members live on each startup's page. */
export default async function PeoplePage() {
  const profile = await requireOrgRole("ADMIN");
  const supabase = await createClient();
  const { data: people } = await supabase
    .from("users")
    .select("id, full_name, email, role, is_active")
    .in("role", ["ADMIN", "STAFF"])
    .order("role")
    .order("full_name");

  return (
    <>
      <PageHeader
        title="People & access"
        description={`${profile.organization.name}'s own team. Founders and members are added on each startup's page.`}
      />
      <Card>
        <CardHeader>
          <CardTitle>Give someone access</CardTitle>
          <CardDescription>
            Staff can book meeting rooms for the organisation (no startup credits). Admins can do everything you can.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddPersonForm mode="org" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Your team ({people?.length ?? 0})</CardTitle>
        </CardHeader>
        <PeopleTable people={people ?? []} canManage={(p) => p.id !== profile.id} />
      </Card>
    </>
  );
}
