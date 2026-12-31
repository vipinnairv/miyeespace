import Link from "next/link";
import { cookies } from "next/headers";
import { Mail, MapPin } from "lucide-react";
import { COMPANY, isPlaceholder } from "@/lib/company";
import { Brand } from "@/components/layout/brand";
import { LEGAL_LINKS } from "@/components/public/legal-links";
import { Button } from "@/components/ui/button";

/** Shell for the public website: home, About and the legal pages. */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  // Someone with a sign-in cookie (after trying the demo, say) gets a way back to the app.
  // Only the cookie's presence is checked: no database call on public pages.
  const signedIn = (await cookies()).getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div aria-hidden className="rainbow-bar h-1" />
      <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="MiyeeSpace home">
            <Brand />
          </Link>
          <nav aria-label="Site" className="ml-auto hidden items-center gap-6 text-sm md:flex">
            <Link href="/#features" className="text-muted-foreground hover:text-foreground">Features</Link>
            <Link href="/about#pricing" className="text-muted-foreground hover:text-foreground">Pricing</Link>
            <Link href="/about" className="text-muted-foreground hover:text-foreground">About</Link>
            <Link href="/data-protection" className="text-muted-foreground hover:text-foreground">Your data</Link>
            <Link href="/demo" className="font-semibold text-primary hover:underline">Try the demo</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {signedIn ? (
              <Button asChild size="sm">
                <Link href="/dashboard">Open dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/request-access">Request access</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="on-dark bg-(--sidebar)">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="flex flex-col gap-4">
            <Brand />
            <p className="max-w-sm text-sm text-muted-foreground">
              Meeting rooms, seats, free credits, invoices and reports for incubators and co-working spaces, in one place.
            </p>
            <p className="text-sm text-muted-foreground">Data hosted in India (Mumbai).</p>
          </div>
          <div>
            <h2 className="mb-3 text-sm font-bold">Company &amp; legal</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-muted-foreground hover:text-white">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-sm font-bold">Contact</h2>
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              <li className="font-semibold text-white">{COMPANY.product}</li>
              {!isPlaceholder(COMPANY.address) && (
                <li className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-amber-300" />{COMPANY.address}</li>
              )}
              {!isPlaceholder(COMPANY.email) && (
                <li className="flex gap-2"><Mail className="mt-0.5 size-4 shrink-0 text-amber-300" />
                  <a href={`mailto:${COMPANY.email}`} className="hover:text-white">{COMPANY.email}</a>
                </li>
              )}
              <li><Link href="/about#support" className="hover:text-white">Support the community →</Link></li>
              <li><Link href="/request-access" className="hover:text-white">Send an enquiry →</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t">
          <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted-foreground sm:px-6">
            © {new Date().getFullYear()} {COMPANY.product}. Free software, {COMPANY.nature}, maintained by {COMPANY.operator}.
          </p>
        </div>
      </footer>
    </div>
  );
}
