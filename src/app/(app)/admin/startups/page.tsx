import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { contractStatus } from "@/lib/queries";
import { TIER_LABEL } from "@/lib/domain";
import { formatCredits, formatDate, monthStartIST, todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ContractBadge } from "@/components/startups/contract-badge";

export const metadata: Metadata = { title: "Startups" };

export default async function StartupsPage() {
  const supabase = await createClient();
  const today = todayIST();
  const [{ data: startups }, { data: usage }] = await Promise.all([
    supabase.from("startups").select("*, cabin:spaces(name), users!users_startup_id_fkey(count)").order("name"),
    supabase.from("v_monthly_credit_summary").select("startup_id, balance").eq("period_month", monthStartIST()),
  ]);
  const balance = new Map((usage ?? []).map((u) => [u.startup_id, Number(u.balance)]));

  return (
    <>
      <PageHeader
        title="Startups"
        description="Incubated startups, their tier, contract and workspace."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/admin/startups/import">
                <Upload /> Bulk upload
              </Link>
            </Button>
            <Button asChild>
              <Link href="/admin/startups/new">
                <Plus /> Add startup
              </Link>
            </Button>
          </>
        }
      />
      <Card>
        {startups && startups.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Startup</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead>Contract</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead className="text-right">People</TableHead>
                <TableHead className="text-right">Credits left</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {startups.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <Link href={`/admin/startups/${s.id}`} className="font-semibold text-primary hover:underline">
                      {s.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant="accent">{TIER_LABEL[s.tier]}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <ContractBadge status={contractStatus(s, today)} />
                      <span className="text-xs text-muted-foreground">until {formatDate(`${s.contract_end}T12:00:00+05:30`)}</span>
                      {!s.lease_approved_at && (
                        <Link href={`/admin/startups/${s.id}?tab=lease`} className="text-xs font-semibold text-danger hover:underline">
                          Lease to approve
                        </Link>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{s.cabin?.name ?? <span className="text-muted-foreground">None</span>}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.users[0]?.count ?? 0}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCredits(balance.get(s.id) ?? s.monthly_credits)}
                    <span className="text-muted-foreground"> / {formatCredits(s.monthly_credits)}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="p-10 text-center text-muted-foreground">No startups yet. Add the first one.</p>
        )}
      </Card>
    </>
  );
}
