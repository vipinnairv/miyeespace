import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ACTION_LABEL, describeChanges, ENTITY_LABEL } from "@/lib/activity";
import { addMonths, formatDate, formatMonth, formatTime, istToISO } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { MonthNav, parseMonthParam } from "@/components/billing/month-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Activity log" };

const PAGE = 50;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ month?: string; type?: string; page?: string }> }) {
  const sp = await searchParams;
  const month = parseMonthParam(sp.month);
  const type = sp.type && Object.hasOwn(ENTITY_LABEL, sp.type) ? sp.type : "";
  const page = Math.max(1, Math.min(1000, Number.parseInt(sp.page ?? "1", 10) || 1));

  const supabase = await createClient();
  let query = supabase
    .from("activity_log")
    .select("id, at, actor_name, action, entity, startup_id, startup_name, label, changes")
    .gte("at", istToISO(month, "00:00"))
    .lt("at", istToISO(addMonths(month, 1), "00:00"))
    .order("at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE); // one extra row tells whether there is a next page
  if (type) query = query.eq("entity", type);
  const { data, error } = await query;
  const rows = (data ?? []).slice(0, PAGE);
  const more = (data ?? []).length > PAGE;

  const keep: Record<string, string> = type ? { type } : {};
  const pageHref = (p: number) => `/admin/activity?${new URLSearchParams({ ...keep, month: month.slice(0, 7), page: String(p) })}`;

  return (
    <>
      <PageHeader
        title="Activity log"
        description="Who changed what, and when: invoices, payments, leases, allotments, people and settings. Nobody can edit it."
        actions={<MonthNav basePath="/admin/activity" month={month} extra={keep} />}
      />
      {error ? (
        <Card>
          <CardContent className="pt-5 text-sm">
            <p>The activity log isn&apos;t switched on for this site yet. It starts recording once its database update has been run.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <form action="/admin/activity" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="month" value={month.slice(0, 7)} />
            <Select name="type" defaultValue={type} aria-label="Show" className="w-auto min-w-48">
              <option value="">Everything</option>
              {Object.entries(ENTITY_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Button type="submit" variant="outline">
              Show
            </Button>
          </form>
          <Card>
            {rows.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Who</TableHead>
                    <TableHead>What</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const changes = describeChanges(r.changes);
                    return (
                      <TableRow key={r.id} className="align-top">
                        <TableCell className="whitespace-nowrap">
                          {formatDate(r.at)}
                          <div className="text-xs text-muted-foreground">{formatTime(r.at)}</div>
                        </TableCell>
                        <TableCell className="font-semibold">{r.actor_name ?? "MiyeeSpace"}</TableCell>
                        <TableCell>
                          <Badge variant={r.action === "REMOVED" ? "danger" : r.action === "ADDED" ? "success" : "muted"}>{ACTION_LABEL[r.action] ?? r.action}</Badge>
                          <div className="mt-1 text-sm">{ENTITY_LABEL[r.entity] ?? r.entity}</div>
                        </TableCell>
                        <TableCell className="min-w-64 text-sm">
                          {r.label && <div className="font-semibold">{r.label}</div>}
                          {r.startup_name && r.entity !== "startups" && (
                            <Link href={`/admin/startups/${r.startup_id}`} className="text-primary hover:underline">
                              {r.startup_name}
                            </Link>
                          )}
                          {changes.length > 0 && (
                            <ul className="mt-1 text-muted-foreground">
                              {changes.map((c) => (
                                <li key={c}>{c}</li>
                              ))}
                            </ul>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <CardContent className="pt-5 text-sm text-muted-foreground">
                Nothing recorded in {formatMonth(month)}
                {type ? ` for ${ENTITY_LABEL[type]!.toLowerCase()}` : ""}.
              </CardContent>
            )}
          </Card>
          {(page > 1 || more) && (
            <nav aria-label="Pages" className="flex justify-between">
              {page > 1 ? (
                <Button asChild variant="outline">
                  <Link href={pageHref(page - 1)}>Newer</Link>
                </Button>
              ) : (
                <span />
              )}
              {more && (
                <Button asChild variant="outline">
                  <Link href={pageHref(page + 1)}>Older</Link>
                </Button>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
