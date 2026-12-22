import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrgStats } from "@/lib/commander";
import { getOrigin } from "@/lib/org";
import { ROLE_LABEL } from "@/lib/domain";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyLink } from "@/components/orgs/copy-link";
import { OrgCoreForm } from "@/components/orgs/org-core-form";
import { OrgSettingsForm } from "@/components/orgs/org-settings-form";
import { AddPersonForm } from "@/components/team/add-person-form";
import { PersonPasswordButton } from "@/components/team/person-password-button";

export const metadata: Metadata = { title: "Organisation" };

export default async function CommanderOrgPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const [{ orgId }, { created }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(orgId).success) notFound();
  // Behind the SUPER_ADMIN guard: the service role reads this org's admins.
  const admin = createAdminClient();
  const [{ data: org }, { data: admins }, stats, origin] = await Promise.all([
    admin.from("organizations").select("*").eq("id", orgId).maybeSingle(),
    admin.from("users").select("id, full_name, email, role, is_active").eq("org_id", orgId).eq("role", "ADMIN").order("full_name"),
    getOrgStats(),
    getOrigin(),
  ]);
  if (!org) notFound();
  const s = stats.get(org.id);

  return (
    <>
      <Link href="/commander/organizations" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Organisations
      </Link>
      <PageHeader
        title={org.name}
        description={`${s?.startups ?? 0} startups · ${s?.people ?? 0} people · ${s?.spaces ?? 0} rooms`}
        actions={
          <Link href={`/o/${org.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            View login page <ExternalLink className="size-4" />
          </Link>
        }
      />
      {created && (
        <p className="rounded-md bg-success-soft px-4 py-3 text-sm text-success" role="status">
          Organisation created. Send the sign-in link below to their admin.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Links to share</CardTitle>
          <CardDescription>The admin shares these with their startups and staff.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <CopyLink label="Sign-in page" url={`${origin}/o/${org.slug}`} />
          <CopyLink label="Startup join request" url={`${origin}/o/${org.slug}/join`} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Admins</CardTitle>
          <CardDescription>Admins manage rooms, startups, people, approvals and billing for {org.name}.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <ul className="divide-y rounded-md border">
            {(admins ?? []).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  <span className="font-semibold">{a.full_name}</span> · {a.email}
                </span>
                <span className="flex items-center gap-2">
                  {a.is_active && <PersonPasswordButton userId={a.id} name={a.full_name} />}
                  <Badge variant={a.is_active ? "default" : "muted"}>{a.is_active ? ROLE_LABEL[a.role] : "access off"}</Badge>
                </span>
              </li>
            ))}
            {!admins?.length && <li className="px-4 py-3 text-sm text-muted-foreground">No admins yet.</li>}
          </ul>
          <AddPersonForm mode="commander" orgId={org.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Name, link and status</CardTitle>
        </CardHeader>
        <CardContent>
          <OrgCoreForm org={org} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Branding and settings</CardTitle>
          <CardDescription>Their admin can also change these from Settings &amp; branding.</CardDescription>
        </CardHeader>
        <CardContent>
          <OrgSettingsForm org={org} asCommander />
        </CardContent>
      </Card>
    </>
  );
}
