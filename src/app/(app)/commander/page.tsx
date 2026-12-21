import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgStats } from "@/lib/commander";
import { ORG_TYPE_LABEL, type OrgType } from "@/lib/domain";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/credits/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Commander" };

export default async function CommanderHome() {
  const supabase = await createClient();
  const [{ data: orgs }, { data: enquiries }, stats] = await Promise.all([
    supabase.from("organizations").select("id, name, slug, org_type, city, is_active").order("created_at", { ascending: false }),
    supabase.from("enquiries").select("id, org_name, org_type, city, contact_name, startups_count, status, created_at").order("created_at", { ascending: false }).limit(6),
    getOrgStats(),
  ]);
  const totals = [...stats.values()].reduce((a, s) => ({ startups: a.startups + s.startups, people: a.people + s.people }), { startups: 0, people: 0 });
  const newCount = (enquiries ?? []).filter((e) => e.status === "NEW").length;

  return (
    <>
      <PageHeader
        title="Commander"
        description="Every organisation on MiyeeSpace."
        actions={
          <Button asChild>
            <Link href="/commander/organizations/new">
              <Plus /> New organisation
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Organisations" value={orgs?.length ?? 0} hint={`${(orgs ?? []).filter((o) => o.is_active).length} active`} />
        <StatCard label="Startups" value={totals.startups} hint="Across all organisations" />
        <StatCard label="People with access" value={totals.people} hint="Admins, staff, founders, members" />
        <StatCard label="New enquiries" value={newCount} hint="Waiting for you" tone={newCount ? "accent" : "default"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Latest enquiries</CardTitle>
            <Link href="/commander/enquiries" className="text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {enquiries?.length ? (
              <ul className="divide-y">
                {enquiries.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{e.org_name}</div>
                      <div className="text-muted-foreground">
                        {ORG_TYPE_LABEL[e.org_type as OrgType]} · {e.city ?? "—"} · {e.startups_count ?? "?"} startups ·{" "}
                        {formatDate(e.created_at)}
                      </div>
                    </div>
                    <Badge variant={e.status === "NEW" ? "accent" : "muted"}>{e.status.toLowerCase()}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No enquiries yet. Share {"/request-access"}.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Organisations</CardTitle>
            <Link href="/commander/organizations" className="text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {orgs?.length ? (
              <ul className="divide-y">
                {orgs.slice(0, 6).map((o) => {
                  const s = stats.get(o.id);
                  return (
                    <li key={o.id}>
                      <Link href={`/commander/organizations/${o.id}`} className="group flex items-center justify-between gap-3 py-3 text-sm">
                        <div className="min-w-0">
                          <div className="truncate font-semibold group-hover:text-primary">{o.name}</div>
                          <div className="text-muted-foreground">
                            {s?.startups ?? 0} startups · {s?.people ?? 0} people · {s?.spaces ?? 0} rooms
                          </div>
                        </div>
                        {o.is_active ? <ArrowRight className="size-4 text-muted-foreground" /> : <Badge variant="muted">paused</Badge>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No organisations yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
