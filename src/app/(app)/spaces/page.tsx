import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/layout/page-header";
import { SpaceCard } from "@/components/spaces/space-card";

export const metadata: Metadata = { title: "Spaces" };

export default async function SpacesPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: spaces } = await supabase
    .from("spaces")
    .select("*")
    .eq("is_bookable", true)
    .eq("is_active", true)
    .order("hourly_credit_cost");

  const instant = (spaces ?? []).filter((s) => !s.requires_approval);
  const approval = (spaces ?? []).filter((s) => s.requires_approval);
  const isAdmin = profile.role === "ADMIN";
  const actionLabel = isAdmin ? "View schedule" : "Check availability";

  return (
    <>
      <PageHeader
        title={isAdmin ? "Spaces" : "Book a space"}
        description="Shared spaces at the IIMA Ventures campus. All times are IST."
      />
      {[
        { title: "Instant booking", hint: "Confirmed the moment you book.", list: instant },
        {
          title: "Venues that need approval",
          hint: "The facility team reviews these and sets up AV, mics or projectors on request.",
          list: approval,
        },
      ].map(
        (group) =>
          group.list.length > 0 && (
            <section key={group.title} className="flex flex-col gap-3">
              <div>
                <h2 className="text-base font-bold">{group.title}</h2>
                <p className="text-sm text-muted-foreground">{group.hint}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.list.map((space) => (
                  <SpaceCard key={space.id} space={space} actionLabel={actionLabel} />
                ))}
              </div>
            </section>
          ),
      )}
      {(spaces ?? []).length === 0 && (
        <p className="rounded-lg border border-dashed bg-card p-8 text-center text-muted-foreground">
          No spaces are open for booking right now.
        </p>
      )}
    </>
  );
}
