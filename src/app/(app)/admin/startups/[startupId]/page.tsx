import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireOrgRole } from "@/lib/auth/session";
import { contractStatus, getAvailableCabins, getTierDefaults } from "@/lib/queries";
import { TIER_LABEL } from "@/lib/domain";
import { addMonths, formatMonth, monthStartIST, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StartupForm } from "@/components/startups/startup-form";
import { ContractBadge } from "@/components/startups/contract-badge";
import { AddPersonForm } from "@/components/team/add-person-form";
import { PeopleTable } from "@/components/team/people-table";

export default async function StartupDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ startupId: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const [{ startupId }, { created }, profile] = await Promise.all([params, searchParams, requireOrgRole("ADMIN")]);
  const supabase = await createClient();
  const { data: startup } = await supabase.from("startups").select("*").eq("id", startupId).maybeSingle();
  if (!startup) notFound();

  const tierDefaults = getTierDefaults(profile.organization);
  const [{ data: people }, cabins] = await Promise.all([
    supabase.from("users").select("id, full_name, email, role, is_active").eq("startup_id", startup.id).order("role").order("full_name"),
    getAvailableCabins(startup.id),
  ]);

  // Statement months: contract start (or 6 months back) to this month, newest first.
  const current = monthStartIST();
  const firstMonth = `${startup.contract_start.slice(0, 7)}-01`;
  const months: string[] = [];
  for (let m = current; m >= firstMonth && months.length < 6; m = addMonths(m, -1)) months.push(m);

  return (
    <>
      <Link href="/admin/startups" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Startups
      </Link>
      <PageHeader
        title={startup.name}
        description={
          <span className="inline-flex items-center gap-2">
            <Badge variant="accent">{TIER_LABEL[startup.tier]}</Badge>
            <ContractBadge status={contractStatus(startup, todayIST())} />
          </span>
        }
      />

      {created && (people ?? []).length === 0 && (
        <p className="rounded-md bg-primary-soft px-4 py-3 text-sm text-primary">
          Startup created. Add the founder below so they can sign in and invite their team.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <StartupForm startup={startup} cabins={cabins} tierDefaults={tierDefaults} />
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Statements</CardTitle>
            <CardDescription>Credit use and overage by month.</CardDescription>
          </CardHeader>
          <CardContent>
            {months.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {months.map((m) => (
                  <li key={m}>
                    <Link
                      href={`/statements/${startup.id}/${m.slice(0, 7)}`}
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-primary-soft hover:text-primary"
                    >
                      <FileText className="size-4" /> {formatMonth(m)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Available once the contract starts.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>People</CardTitle>
        </CardHeader>
        <PeopleTable people={people ?? []} canManage={() => true} />
        <CardContent className="mt-2 flex flex-col gap-3 border-t pt-5">
          <h4 className="text-sm font-bold">Add a person</h4>
          <AddPersonForm mode="admin" startups={[]} fixedStartupId={startup.id} />
        </CardContent>
      </Card>
    </>
  );
}
