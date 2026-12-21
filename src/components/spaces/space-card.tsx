import Link from "next/link";
import { ArrowRight, Clock, ShieldCheck, Users, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CATEGORY_LABEL } from "@/lib/domain";
import { creditsLabel, formatCredits } from "@/lib/utils";
import type { Tables } from "@/types/database.types";

export function SpaceCard({ space, actionLabel }: { space: Tables<"spaces">; actionLabel: string }) {
  return (
    <Link href={`/spaces/${space.id}`} className="group rounded-lg focus-visible:outline-offset-4">
      <Card className="flex h-full flex-col transition-shadow group-hover:shadow-md group-hover:border-primary/40">
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {CATEGORY_LABEL[space.category]}
            </span>
            {space.requires_approval ? (
              <Badge variant="accent">
                <ShieldCheck className="size-3" /> Needs approval
              </Badge>
            ) : (
              <Badge variant="success">
                <Zap className="size-3" /> Instant
              </Badge>
            )}
          </div>
          <h3 className="text-base font-bold leading-snug">{space.name}</h3>
          <div className="mt-auto flex items-center gap-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" /> {space.capacity}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" /> {creditsLabel(space.hourly_credit_cost)}/hr
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between border-t px-5 py-3 text-sm font-semibold text-primary">
          {actionLabel}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </div>
      </Card>
    </Link>
  );
}
