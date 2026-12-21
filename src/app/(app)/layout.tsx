import { LogOut } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { getCreditSnapshot, getPendingApprovalCount } from "@/lib/queries";
import { signOut } from "@/lib/actions/auth";
import { ROLE_LABEL, TIER_LABEL } from "@/lib/domain";
import { AppNav } from "@/components/layout/app-nav";
import { Brand } from "@/components/layout/brand";
import { CreditMeter } from "@/components/credits/credit-meter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  const [snapshot, pendingCount] = await Promise.all([
    profile.startup ? getCreditSnapshot(profile.startup) : null,
    profile.role === "ADMIN" ? getPendingApprovalCount() : 0,
  ]);

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card px-3 py-5 md:flex">
        <Brand className="px-2" />
        <div className="mt-8 flex-1">
          <AppNav role={profile.role} pendingCount={pendingCount} />
        </div>
        <form action={signOut}>
          <Button type="submit" variant="ghost" className="w-full justify-start text-muted-foreground">
            <LogOut /> Sign out
          </Button>
        </form>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur">
          <div className="flex items-center gap-4 px-4 py-3 md:px-8">
            <Brand className="md:hidden" />
            <div className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
              {profile.startup ? (
                <>
                  <span className="truncate font-semibold">{profile.startup.name}</span>
                  <Badge variant="accent">{TIER_LABEL[profile.startup.tier]}</Badge>
                </>
              ) : (
                <span className="font-semibold">Facility &amp; Finance</span>
              )}
            </div>
            <div className="ml-auto flex items-center gap-6">
              {snapshot && <CreditMeter snapshot={snapshot} className="hidden sm:flex" />}
              <div className="text-right leading-tight">
                <div className="text-sm font-semibold">{profile.full_name}</div>
                <div className="text-xs text-muted-foreground">{ROLE_LABEL[profile.role]}</div>
              </div>
              <form action={signOut} className="md:hidden">
                <Button type="submit" variant="ghost" size="icon" aria-label="Sign out">
                  <LogOut />
                </Button>
              </form>
            </div>
          </div>
          <div className="border-t px-2 py-1.5 md:hidden">
            <AppNav role={profile.role} pendingCount={pendingCount} orientation="horizontal" />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
