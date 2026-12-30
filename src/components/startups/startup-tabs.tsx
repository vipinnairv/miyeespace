import Link from "next/link";
import { cn } from "@/lib/utils";

export const STARTUP_TABS = [
  { id: "overview", label: "Overview" },
  { id: "company", label: "Company & KYC" },
  { id: "lease", label: "Lease" },
  { id: "rent", label: "Rent & credits" },
  { id: "deposit", label: "Security deposit" },
  { id: "documents", label: "Documents" },
  { id: "account", label: "Account" },
] as const;
export type StartupTab = (typeof STARTUP_TABS)[number]["id"];

export const parseTab = (v: string | undefined): StartupTab =>
  (STARTUP_TABS.find((t) => t.id === v)?.id ?? "overview") as StartupTab;

export function StartupTabs({ startupId, current, flags }: { startupId: string; current: StartupTab; flags?: Partial<Record<StartupTab, string>> }) {
  return (
    <nav aria-label="Startup sections" className="-mx-1 flex gap-1 overflow-x-auto border-b px-1">
      {STARTUP_TABS.map((t) => (
        <Link
          key={t.id}
          href={t.id === "overview" ? `/admin/startups/${startupId}` : `/admin/startups/${startupId}?tab=${t.id}`}
          scroll={false}
          aria-current={current === t.id ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors",
            current === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
          {flags?.[t.id] && <span className="rounded-full bg-accent-soft px-1.5 text-[11px] text-accent-foreground">{flags[t.id]}</span>}
        </Link>
      ))}
    </nav>
  );
}
