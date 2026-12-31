import { LogOut } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import {
  getCreditSnapshot,
  getNewEnquiryCount,
  getPendingApprovalCount,
  getPendingJoinCount,
} from "@/lib/queries";
import { signOut } from "@/lib/actions/auth";
import { brandStyle } from "@/lib/org";
import { ROLE_LABEL, TIER_LABEL } from "@/lib/domain";
import { AppNav } from "@/components/layout/app-nav";
import { Brand } from "@/components/layout/brand";
import { OrgBrand } from "@/components/layout/org-brand";
import { CreditMeter } from "@/components/credits/credit-meter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SiteFooterLinks } from "@/components/public/legal-links";
import { HelpPanel } from "@/components/help/help-panel";
import { COMPANY } from "@/lib/company";
import { DemoBanner } from "@/components/demo/demo-banner";
import { inDemo } from "@/lib/demo/guard";
import { DEMO_ACCOUNTS, DEMO_ROLES } from "@/lib/demo/config";

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?"
  );
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile();
  const org = profile.organization;
  const isAdmin = profile.role === "ADMIN";
  const [snapshot, pending, joins, enquiries] = await Promise.all([
    profile.startup ? getCreditSnapshot(profile.startup) : null,
    isAdmin ? getPendingApprovalCount() : 0,
    isAdmin ? getPendingJoinCount() : 0,
    profile.role === "SUPER_ADMIN" ? getNewEnquiryCount() : 0,
  ]);
  const counts = { pending, joins, enquiries };
  const demoRole = inDemo(profile) ? (DEMO_ROLES.find((r) => DEMO_ACCOUNTS[r].email === profile.email.toLowerCase()) ?? null) : undefined;

  const brand = org ? (
    <OrgBrand
      name={org.name}
      logoUrl={org.logo_url}
      tagline={org.tagline ?? "on MiyeeSpace"}
    />
  ) : (
    <Brand />
  );
  const context = profile.startup ? (
    <>
      <span className="truncate font-semibold">{profile.startup.name}</span>
      <Badge variant="accent">{TIER_LABEL[profile.startup.tier]}</Badge>
    </>
  ) : (
    <span className="truncate font-semibold">
      {profile.role === "SUPER_ADMIN"
        ? "MiyeeSpace Commander"
        : isAdmin
          ? "Facility & Finance"
          : org?.name}
    </span>
  );

  return (
    <div className="flex min-h-dvh" style={brandStyle(org?.brand_color)}>
      <div className="on-dark hidden w-64 shrink-0 bg-(--sidebar) md:block">
        <aside className="sticky top-0 flex h-dvh flex-col px-3 py-5">
          <div className="px-2">{brand}</div>
          <div className="mt-8 flex-1 overflow-y-auto pr-1">
            <AppNav role={profile.role} counts={counts} dark />
          </div>
          <form action={signOut} className="border-t pt-3">
            <Button
              type="submit"
              variant="ghost"
              className="w-full justify-start text-muted-foreground hover:text-white"
            >
              <LogOut /> Sign out
            </Button>
          </form>
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur">
          <div aria-hidden className="rainbow-bar h-1" />
          {demoRole !== undefined && <DemoBanner current={demoRole} />}
          <div className="flex items-center gap-4 px-4 py-3 md:px-8">
            <div className="min-w-0 md:hidden">{brand}</div>
            <div className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
              {context}
            </div>
            <div className="ml-auto flex items-center gap-4 md:gap-6">
              {profile.role !== "SUPER_ADMIN" && (
                <HelpPanel
                  role={profile.role}
                  supportEmail={isAdmin || profile.role === "STAFF" ? COMPANY.email : org?.contact_email}
                />
              )}
              {snapshot && (
                <CreditMeter snapshot={snapshot} className="hidden sm:flex" />
              )}
              <div className="flex items-center gap-2.5">
                <div className="text-right leading-tight">
                  <div className="text-sm font-semibold">
                    {profile.full_name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {ROLE_LABEL[profile.role]}
                  </div>
                </div>
                <span
                  aria-hidden
                  className="brand-gradient grid size-9 place-items-center rounded-full text-xs font-bold text-white"
                >
                  {initials(profile.full_name)}
                </span>
              </div>
              <form action={signOut} className="md:hidden">
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  aria-label="Sign out"
                >
                  <LogOut />
                </Button>
              </form>
            </div>
          </div>
          <div className="border-t px-2 py-1.5 md:hidden">
            <AppNav
              role={profile.role}
              counts={counts}
              orientation="horizontal"
            />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-6">
            {children}
          </div>
        </main>
        <SiteFooterLinks className="px-4 pb-6 md:px-8" />
      </div>
    </div>
  );
}
