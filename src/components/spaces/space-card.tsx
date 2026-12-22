import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, ImageOff, MapPin, ShieldCheck, Users, XCircle, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CATEGORY_LABEL } from "@/lib/domain";
import { cn, creditsLabel } from "@/lib/utils";
import type { Tables } from "@/types/database.types";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function SpaceCard({
  space,
  propertyName,
  creditValue,
  actionLabel,
  href,
  availability,
}: {
  space: Tables<"spaces">;
  propertyName?: string;
  creditValue: number;
  actionLabel: string;
  href?: string;
  /** Set when the visitor checked a date and time. */
  availability?: "free" | "busy";
}) {
  const photo = space.photo_urls[0];
  return (
    <Link href={href ?? `/spaces/${space.id}`} className="group rounded-lg focus-visible:outline-offset-4">
      <Card className="flex h-full flex-col overflow-hidden transition-shadow group-hover:border-primary/40 group-hover:shadow-md">
        <div className="relative aspect-[16/9] bg-surface">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- user-uploaded photo
            <img src={photo} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <div className="grid size-full place-items-center text-muted-foreground">
              <ImageOff className="size-6" />
            </div>
          )}
          {space.photo_urls.length > 1 && (
            <span className="absolute right-2 bottom-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-semibold text-white">
              +{space.photo_urls.length - 1} photos
            </span>
          )}
          {availability && (
            <span
              className={cn(
                "absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold",
                availability === "free" ? "bg-success text-white" : "bg-danger text-white",
              )}
            >
              {availability === "free" ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
              {availability === "free" ? "Available" : "Booked"}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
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
          {space.description && <p className="text-sm text-muted-foreground">{space.description}</p>}
          {(space.location || propertyName) && (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" /> {[space.location, propertyName].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" /> {space.capacity}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" /> {creditsLabel(space.hourly_credit_cost)}/hr
            </span>
            <span className="font-semibold text-foreground">{inr(Number(space.hourly_credit_cost) * creditValue)}/hr</span>
          </div>
        </div>
        <div className="flex items-center justify-between border-t px-4 py-3 text-sm font-semibold text-primary">
          {actionLabel}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </div>
      </Card>
    </Link>
  );
}
