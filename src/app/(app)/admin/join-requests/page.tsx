import type { Metadata } from "next";
import { requireOrgRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getOrigin } from "@/lib/org";
import { addDays, formatDate, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyLink } from "@/components/orgs/copy-link";
import { JoinReview } from "@/components/startups/join-review";

export const metadata: Metadata = { title: "Join requests" };

export default async function JoinRequestsPage() {
  const [profile, origin] = await Promise.all([requireOrgRole("ADMIN"), getOrigin()]);
  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("join_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  const pending = (requests ?? []).filter((r) => r.status === "PENDING");
  const done = (requests ?? []).filter((r) => r.status !== "PENDING").slice(0, 20);
  const today = todayIST();
  const nextYear = new Date(`${today}T00:00:00Z`);
  nextYear.setUTCFullYear(nextYear.getUTCFullYear() + 1);
  const defaultEnd = addDays(nextYear.toISOString().slice(0, 10), -1);

  return (
    <>
      <PageHeader title="Join requests" description="Startups that asked to join through your join link." />
      <Card>
        <CardContent className="pt-5">
          <CopyLink label="Your join link (share with new startups)" url={`${origin}/o/${profile.organization.slug}/join`} />
        </CardContent>
      </Card>

      {pending.length ? (
        pending.map((r) => (
          <Card key={r.id} className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-1 text-sm">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-base font-bold">{r.startup_name}</span>
                <span className="text-muted-foreground">requested {formatDate(r.created_at)}</span>
              </div>
              <div>
                {r.founder_name} · <a href={`mailto:${r.email}`} className="text-primary hover:underline">{r.email}</a>
                {r.phone && ` · ${r.phone}`}
                {r.team_size !== null && ` · team of ${r.team_size}`}
              </div>
              {r.website && <div className="text-muted-foreground">{r.website}</div>}
              {r.message && <p className="whitespace-pre-line text-muted-foreground">{r.message}</p>}
            </div>
            <div className="border-t pt-4">
              <JoinReview id={r.id} defaultStart={today} defaultEnd={defaultEnd} />
            </div>
          </Card>
        ))
      ) : (
        <Card className="p-10 text-center text-muted-foreground">No requests waiting.</Card>
      )}

      {done.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recently handled</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {done.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-semibold">{r.startup_name}</span> · {r.founder_name}
                  </span>
                  <Badge variant={r.status === "APPROVED" ? "success" : "muted"}>{r.status.toLowerCase()}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
