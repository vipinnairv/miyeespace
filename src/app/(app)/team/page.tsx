import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AddPersonForm } from "@/components/team/add-person-form";
import { PeopleTable } from "@/components/team/people-table";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const profile = await requireRole("FOUNDER");
  const supabase = await createClient();
  const { data: people } = await supabase
    .from("users")
    .select("id, full_name, email, role, is_active")
    .eq("startup_id", profile.startup_id!)
    .order("role")
    .order("full_name");

  return (
    <>
      <PageHeader title="Team" description={`People at ${profile.startup!.name} who can book spaces.`} />
      <Card>
        <CardHeader>
          <CardTitle>Add a team member</CardTitle>
          <CardDescription>Members book within your startup&apos;s free credits. Only founders can go into overage.</CardDescription>
        </CardHeader>
        <CardContent>
          <AddPersonForm mode="founder" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Everyone</CardTitle>
          <CardDescription>
            Turning off access keeps their booking history. Their upcoming bookings stay until you cancel them.
          </CardDescription>
        </CardHeader>
        <PeopleTable people={people ?? []} canManage={(p) => p.role === "MEMBER"} />
      </Card>
    </>
  );
}
