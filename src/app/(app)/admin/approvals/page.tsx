import type { Metadata } from "next";
import { CalendarClock, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { TIER_LABEL } from "@/lib/domain";
import { creditsLabel, formatCredits, formatRange } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { AvFlags } from "@/components/bookings/av-flags";
import { OverageBadge } from "@/components/bookings/status-badge";
import { ReviewActions } from "@/components/bookings/review-actions";

export const metadata: Metadata = { title: "Approvals" };

export default async function ApprovalsPage() {
  const supabase = await createClient();
  const { data: pending } = await supabase
    .from("bookings")
    .select(
      "id, starts_at, ends_at, purpose, av_requirements, credits_used, overage_credits, is_overage, created_at, space:spaces(name, capacity), startup:startups(name, tier), user:users!bookings_user_id_fkey(full_name, email)",
    )
    .eq("status", "PENDING_APPROVAL")
    .order("starts_at", { ascending: true });

  return (
    <>
      <PageHeader
        title="Approvals"
        description="Boardroom, conference hall and courtyard requests. The slot and credits are held until you decide."
      />
      {pending && pending.length > 0 ? (
        <div className="flex flex-col gap-4">
          {pending.map((b) => (
            <Card key={b.id} className="overflow-hidden">
              <div className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:justify-between">
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold">{b.space?.name}</h3>
                    {b.is_overage && <OverageBadge />}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="size-4" /> {formatRange(b.starts_at, b.ends_at)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="size-4" /> Capacity {b.space?.capacity}
                    </span>
                  </div>
                  <p className="text-sm">{b.purpose}</p>
                  <AvFlags value={b.av_requirements} />
                </div>
                <div className="flex shrink-0 flex-col gap-1 text-sm md:text-right">
                  <div className="font-semibold">
                    {b.startup?.name ?? "Organisation staff"}{" "}
                    {b.startup && <Badge variant="accent">{TIER_LABEL[b.startup.tier]}</Badge>}
                  </div>
                  <div className="text-muted-foreground">
                    {b.user?.full_name} · {b.user?.email}
                  </div>
                  <div className="tabular-nums">
                    {creditsLabel(b.credits_used)}
                    {b.is_overage && (
                      <span className="text-accent-foreground"> ({formatCredits(b.overage_credits)} overage)</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="border-t bg-surface px-5 py-3">
                <ReviewActions bookingId={b.id} />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-10 text-center text-muted-foreground">No requests waiting. All caught up.</Card>
      )}
    </>
  );
}
