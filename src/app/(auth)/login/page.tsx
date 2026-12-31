import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, CalendarDays, Coins, FileText } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { SiteFooterLinks } from "@/components/public/legal-links";
import { LoginForm } from "@/components/auth/login-form";
import { LOGIN_ERRORS } from "@/components/auth/login-errors";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <main className="grid min-h-dvh bg-surface lg:grid-cols-[1fr_1.1fr]">
      <section className="brand-gradient on-dark hidden flex-col justify-between gap-10 px-12 py-14 lg:flex">
        <Link href="/" aria-label="MiyeeSpace home" className="w-fit">
          <Brand />
        </Link>
        <div className="flex flex-col gap-6">
          <h1 className="max-w-md text-3xl leading-tight font-bold">Rooms, seats, credits and invoices, all in one place.</h1>
          <ul className="flex flex-col gap-4 text-sm">
            {[
              [CalendarDays, "Book meeting rooms in seconds", "text-sky-300"],
              [Coins, "See free credits as you use them", "text-amber-300"],
              [FileText, "Monthly invoices, ready to issue", "text-rose-300"],
              [BarChart3, "Occupancy and revenue reports", "text-emerald-300"],
            ].map(([Icon, text, hue]) => {
              const I = Icon as typeof CalendarDays;
              return (
                <li key={text as string} className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-white/12">
                    <I className={`size-4 ${hue as string}`} />
                  </span>
                  {text as string}
                </li>
              );
            })}
          </ul>
        </div>
        <p className="text-xs text-white/70">Data hosted in India · Built for the DPDP Act, 2023</p>
      </section>

      <section className="flex flex-col items-center justify-center gap-8 px-4 py-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <Link href="/" aria-label="MiyeeSpace home" className="lg:hidden">
            <Brand className="justify-center" />
          </Link>
          <Card className="border-t-4 border-t-primary shadow-lg">
            <CardHeader>
              <CardTitle className="text-xl">Sign in</CardTitle>
              <CardDescription>Use the email your organisation registered for you.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {error && LOGIN_ERRORS[error] && (
                <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-foreground" role="alert">
                  {LOGIN_ERRORS[error]}
                </p>
              )}
              <LoginForm next={next ?? "/dashboard"} />
            </CardContent>
          </Card>
          <p className="text-center text-sm text-muted-foreground">
            Run an incubator or co-working space?{" "}
            <Link href="/request-access" className="font-semibold text-primary hover:underline">
              Request access
            </Link>
            {" "}or{" "}
            <Link href="/demo" className="font-semibold text-primary hover:underline">
              try the demo
            </Link>
          </p>
        </div>
        <SiteFooterLinks />
      </section>
    </main>
  );
}
