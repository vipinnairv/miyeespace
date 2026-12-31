import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { cn } from "@/lib/utils";

export const LEGAL_LINKS = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/data-protection", label: "Data protection (DPDP)" },
  { href: "/cookies", label: "Cookies" },
  { href: "/refunds", label: "Contributions & cost-sharing" },
];

/** A quiet row of links for the bottom of app and sign-in pages. */
export function SiteFooterLinks({ className }: { className?: string }) {
  return (
    <footer className={cn("flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground", className)}>
      <span>
        © {new Date().getFullYear()} {COMPANY.product}
      </span>
      {LEGAL_LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="hover:text-foreground hover:underline">
          {l.label}
        </Link>
      ))}
    </footer>
  );
}
