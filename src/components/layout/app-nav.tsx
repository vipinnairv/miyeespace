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
} from "lucide-react";
import type { Enums } from "@/types/database.types";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Enums<"user_role">[];
  badgeKey?: "pending" | "joins" | "enquiries";
};

const NAV: NavItem[] = [
  // Commander (MiyeeSpace super admin)
  { href: "/commander", label: "Overview", icon: LayoutDashboard, roles: ["SUPER_ADMIN"] },
  { href: "/commander/enquiries", label: "Enquiries", icon: Inbox, roles: ["SUPER_ADMIN"], badgeKey: "enquiries" },
  { href: "/commander/organizations", label: "Organisations", icon: Landmark, roles: ["SUPER_ADMIN"] },
  // Everyone in an organisation
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "STAFF", "FOUNDER", "MEMBER"] },
  { href: "/spaces", label: "Book a space", icon: MapPin, roles: ["ADMIN", "STAFF", "FOUNDER", "MEMBER"] },
  { href: "/calendar", label: "Booking calendar", icon: CalendarDays, roles: ["ADMIN", "STAFF", "FOUNDER", "MEMBER"] },
  { href: "/bookings", label: "My bookings", icon: CalendarCheck, roles: ["STAFF", "FOUNDER", "MEMBER"] },
  // Startup side
  { href: "/credits", label: "Credit ledger", icon: Coins, roles: ["FOUNDER"] },
  { href: "/invoices", label: "Invoices", icon: FileText, roles: ["FOUNDER"] },
  { href: "/team", label: "Team", icon: Users, roles: ["FOUNDER"] },
  // Organisation admin side
  { href: "/admin/approvals", label: "Approvals", icon: ClipboardCheck, roles: ["ADMIN"], badgeKey: "pending" },
  { href: "/bookings", label: "All bookings", icon: CalendarCheck, roles: ["ADMIN"] },
  { href: "/admin/startups", label: "Startups", icon: Building2, roles: ["ADMIN"] },
  { href: "/admin/join-requests", label: "Join requests", icon: UserPlus, roles: ["ADMIN"], badgeKey: "joins" },
  { href: "/admin/people", label: "People & access", icon: Users, roles: ["ADMIN"] },
  { href: "/admin/spaces", label: "Space inventory", icon: Warehouse, roles: ["ADMIN"] },
  { href: "/admin/properties", label: "Properties & pricing", icon: Building, roles: ["ADMIN"] },
  { href: "/admin/invoices", label: "Invoices", icon: FileText, roles: ["ADMIN"] },
  { href: "/admin/billing", label: "Room usage", icon: Receipt, roles: ["ADMIN"] },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, roles: ["ADMIN"] },
  { href: "/admin/settings", label: "Settings & branding", icon: Settings, roles: ["ADMIN"] },
  // Everyone
  { href: "/account", label: "My account", icon: KeyRound, roles: ["SUPER_ADMIN", "ADMIN", "STAFF", "FOUNDER", "MEMBER"] },
];

export function AppNav({
  role,
  counts = {},
  orientation = "vertical",
}: {
  role: Enums<"user_role">;
  counts?: Partial<Record<NonNullable<NavItem["badgeKey"]>, number>>;
  orientation?: "vertical" | "horizontal";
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
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
              active
                ? "bg-primary-soft font-semibold text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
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
