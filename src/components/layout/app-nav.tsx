"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, CalendarCheck, ClipboardCheck, Coins, LayoutDashboard, MapPin, Receipt, Users, Warehouse } from "lucide-react";
import type { Enums } from "@/types/database.types";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Enums<"user_role">[];
  badgeKey?: "pending";
};

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "FOUNDER", "MEMBER"] },
  // Startup side
  { href: "/spaces", label: "Book a space", icon: MapPin, roles: ["FOUNDER", "MEMBER"] },
  { href: "/bookings", label: "My bookings", icon: CalendarCheck, roles: ["FOUNDER", "MEMBER"] },
  { href: "/credits", label: "Credit ledger", icon: Coins, roles: ["FOUNDER"] },
  { href: "/team", label: "Team", icon: Users, roles: ["FOUNDER"] },
  // Admin side
  { href: "/admin/approvals", label: "Approvals", icon: ClipboardCheck, roles: ["ADMIN"], badgeKey: "pending" },
  { href: "/bookings", label: "All bookings", icon: CalendarCheck, roles: ["ADMIN"] },
  { href: "/admin/startups", label: "Startups", icon: Building2, roles: ["ADMIN"] },
  { href: "/admin/spaces", label: "Space inventory", icon: Warehouse, roles: ["ADMIN"] },
  { href: "/admin/billing", label: "Billing", icon: Receipt, roles: ["ADMIN"] },
];

export function AppNav({
  role,
  pendingCount = 0,
  orientation = "vertical",
}: {
  role: Enums<"user_role">;
  pendingCount?: number;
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
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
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
            {item.badgeKey === "pending" && pendingCount > 0 && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-foreground">
                {pendingCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
