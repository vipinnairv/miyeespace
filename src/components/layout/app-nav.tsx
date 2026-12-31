"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building,
  Building2,
  CalendarDays,
  FileText,
  KeyRound,
  CalendarCheck,
  ClipboardCheck,
  Coins,
  Inbox,
  LayoutDashboard,
  Landmark,
  MapPin,
  Receipt,
  Settings,
  UserPlus,
  Users,
  Warehouse,
  Layers,
  Map as MapIcon,
  FolderCheck,
  Wallet,
  FileUp,
  ReceiptText,
  Rocket,
  History,
} from "lucide-react";
import type { Enums } from "@/types/database.types";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Enums<"user_role">[];
  badgeKey?: "pending" | "joins" | "enquiries";
  hue: Hue;
};

type Hue = "blue" | "amber" | "green" | "violet" | "rose" | "teal";

/** Icon colours: darker on the light (mobile) bar, brighter on the dark sidebar. */
const HUE: Record<Hue, { light: string; dark: string }> = {
  blue: { light: "text-blue-600", dark: "text-sky-300" },
  amber: { light: "text-amber-600", dark: "text-amber-300" },
  green: { light: "text-emerald-600", dark: "text-emerald-300" },
  violet: { light: "text-violet-600", dark: "text-violet-300" },
  rose: { light: "text-rose-600", dark: "text-rose-300" },
  teal: { light: "text-teal-600", dark: "text-teal-300" },
};

const NAV: NavItem[] = [
  // Commander (MiyeeSpace super admin)
  { href: "/commander", label: "Overview", icon: LayoutDashboard, roles: ["SUPER_ADMIN"], hue: "blue" },
  { href: "/commander/enquiries", label: "Enquiries", icon: Inbox, roles: ["SUPER_ADMIN"], badgeKey: "enquiries", hue: "amber" },
  { href: "/commander/organizations", label: "Organisations", icon: Landmark, roles: ["SUPER_ADMIN"], hue: "violet" },
  // Everyone in an organisation
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "STAFF", "FOUNDER", "MEMBER"], hue: "blue" },
  { href: "/spaces", label: "Book a space", icon: MapPin, roles: ["ADMIN", "STAFF", "FOUNDER", "MEMBER"], hue: "teal" },
  { href: "/floor-map", label: "Floor map", icon: MapIcon, roles: ["ADMIN", "STAFF", "FOUNDER", "MEMBER"], hue: "rose" },
  { href: "/calendar", label: "Booking calendar", icon: CalendarDays, roles: ["ADMIN", "STAFF", "FOUNDER", "MEMBER"], hue: "violet" },
  { href: "/bookings", label: "My bookings", icon: CalendarCheck, roles: ["STAFF", "FOUNDER", "MEMBER"], hue: "green" },
  // Startup side
  { href: "/credits", label: "Credit ledger", icon: Coins, roles: ["FOUNDER"], hue: "amber" },
  { href: "/invoices", label: "Invoices", icon: FileText, roles: ["FOUNDER"], hue: "rose" },
  { href: "/documents", label: "Documents", icon: FolderCheck, roles: ["FOUNDER"], hue: "violet" },
  { href: "/team", label: "Team", icon: Users, roles: ["FOUNDER"], hue: "teal" },
  // Organisation admin side
  { href: "/admin/setup", label: "Setup guide", icon: Rocket, roles: ["ADMIN"], hue: "amber" },
  { href: "/admin/approvals", label: "Approvals", icon: ClipboardCheck, roles: ["ADMIN"], badgeKey: "pending", hue: "amber" },
  { href: "/bookings", label: "All bookings", icon: CalendarCheck, roles: ["ADMIN"], hue: "green" },
  { href: "/admin/startups", label: "Startups", icon: Building2, roles: ["ADMIN"], hue: "violet" },
  { href: "/admin/documents", label: "Documents", icon: FolderCheck, roles: ["ADMIN"], hue: "amber" },
  { href: "/admin/join-requests", label: "Join requests", icon: UserPlus, roles: ["ADMIN"], badgeKey: "joins", hue: "rose" },
  { href: "/admin/people", label: "People & access", icon: Users, roles: ["ADMIN"], hue: "teal" },
  { href: "/admin/spaces", label: "Space inventory", icon: Warehouse, roles: ["ADMIN"], hue: "blue" },
  { href: "/admin/floors", label: "Floors & seats", icon: Layers, roles: ["ADMIN"], hue: "teal" },
  { href: "/admin/properties", label: "Properties & pricing", icon: Building, roles: ["ADMIN"], hue: "violet" },
  { href: "/admin/invoices", label: "Invoices", icon: FileText, roles: ["ADMIN"], hue: "rose" },
  { href: "/admin/consumption", label: "Consumption", icon: ReceiptText, roles: ["ADMIN"], hue: "teal" },
  { href: "/admin/payments", label: "Payments", icon: Wallet, roles: ["ADMIN"], hue: "green" },
  { href: "/admin/billing", label: "Room usage", icon: Receipt, roles: ["ADMIN"], hue: "amber" },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, roles: ["ADMIN"], hue: "green" },
  { href: "/admin/activity", label: "Activity log", icon: History, roles: ["ADMIN"], hue: "blue" },
  { href: "/admin/import", label: "Import from Excel", icon: FileUp, roles: ["ADMIN"], hue: "violet" },
  { href: "/admin/settings", label: "Settings & branding", icon: Settings, roles: ["ADMIN"], hue: "blue" },
  // Everyone
  { href: "/account", label: "My account", icon: KeyRound, roles: ["SUPER_ADMIN", "ADMIN", "STAFF", "FOUNDER", "MEMBER"], hue: "teal" },
];

export function AppNav({
  role,
  counts = {},
  orientation = "vertical",
  dark = false,
}: {
  role: Enums<"user_role">;
  counts?: Partial<Record<NonNullable<NavItem["badgeKey"]>, number>>;
  orientation?: "vertical" | "horizontal";
  /** On the dark sidebar. */
  dark?: boolean;
}) {
  const pathname = usePathname();
  const items = NAV.filter((i) => i.roles.includes(role));

  return (
    <nav
      aria-label="Main"
      className={cn(orientation === "vertical" ? "flex flex-col gap-1" : "flex gap-1 overflow-x-auto")}
    >
      {items.map((item) => {
        // "/commander" is a prefix of its sub-pages, so match it exactly.
        const active =
          pathname === item.href || (item.href !== "/commander" && pathname.startsWith(`${item.href}/`));
        const badge = item.badgeKey ? (counts[item.badgeKey] ?? 0) : 0;
        const Icon = item.icon;
        return (
          <Link
            key={`${item.href}-${item.label}`}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
              dark
                ? active
                  ? "bg-white/14 font-semibold text-white before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-accent"
                  : "text-white/75 hover:bg-white/8 hover:text-white"
                : active
                  ? "bg-primary-soft font-semibold text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4 shrink-0", dark ? HUE[item.hue].dark : HUE[item.hue].light)} />
            <span className="flex-1">{item.label}</span>
            {badge > 0 && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-foreground">
                {badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
