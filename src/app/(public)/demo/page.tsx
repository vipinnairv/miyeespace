import type { Metadata } from "next";
import { Building2, CalendarDays, FileText, KeyRound, Landmark, MapPin, ShieldCheck, Users } from "lucide-react";
import { startDemo } from "@/lib/actions/demo";
import { DEMO_ACCOUNTS, DEMO_ROLES, type DemoRole } from "@/lib/demo/config";
import { DemoButton } from "@/components/demo/demo-button";

export const metadata: Metadata = {
  title: "Try the demo",
  description: "Explore MiyeeSpace with a sample incubator: ten startups, two buildings, floor plans, bookings and invoices. No sign-up.",
};

const ROLE_STYLE: Record<DemoRole, { icon: typeof Landmark; hue: string; sees: string[] }> = {
  admin: { icon: Landmark, hue: "bg-violet-100 text-violet-700", sees: ["Dashboard, approvals and reports", "Floor maps with live occupancy", "Invoices, payments and KYC"] },
  staff: { icon: Users, hue: "bg-sky-100 text-sky-700", sees: ["Today's bookings and calendar", "Book rooms for any startup", "Startups and their seats"] },
  founder: { icon: KeyRound, hue: "bg-amber-100 text-amber-700", sees: ["Book rooms with free credits", "Team, invoices and statements", "KYC document checklist"] },
  member: { icon: CalendarDays, hue: "bg-emerald-100 text-emerald-700", sees: ["Book rooms for the team", "See the team's credit balance", "Your own bookings"] },
};

const INSIDE = [
  { icon: Building2, text: "2 buildings, 6 floors with real-looking floor plans" },
  { icon: MapPin, text: "138 desks, 16 cabins and suites, 19 bookable rooms" },
  { icon: Users, text: "10 startups with founders and teams" },
  { icon: CalendarDays, text: "Six months of bookings and credits" },
  { icon: FileText, text: "Invoices, payments, TDS and a credit note" },
  { icon: ShieldCheck, text: "Leases, deposits and KYC documents" },
];

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <section className="brand-gradient on-dark">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">No sign-up · sample data</span>
          <h1 className="mt-4 max-w-3xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl">Try MiyeeSpace with the Demo Incubator</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/85">
            Pick a role and look around. Book a room, allot a desk, issue an invoice: everything is made-up data, and the demo
            starts fresh every day.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {error && (
          <p className="mb-6 rounded-md bg-accent-soft px-4 py-3 text-sm text-accent-foreground" role="alert">
            The demo didn&apos;t open. Please try again in a moment.
          </p>
        )}
        <h2 className="text-2xl font-bold tracking-tight">Choose how you want to see it</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {DEMO_ROLES.map((role) => {
            const a = DEMO_ACCOUNTS[role];
            const s = ROLE_STYLE[role];
            return (
              <form key={role} action={startDemo} className="flex flex-col rounded-xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
                <input type="hidden" name="role" value={role} />
                <span className={`mb-4 grid size-11 place-items-center rounded-lg ${s.hue}`}>
                  <s.icon className="size-5" />
                </span>
                <h3 className="text-base font-bold">{a.label}</h3>
                <p className="mt-1 text-xs text-muted-foreground">as {a.name}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a.blurb}</p>
                <ul className="mt-4 mb-6 flex flex-col gap-1.5 text-sm">
                  {s.sees.map((x) => (
                    <li key={x} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{x}</li>
                  ))}
                </ul>
                <DemoButton label={`Open as ${a.label.toLowerCase()}`} className="mt-auto h-auto min-h-10 w-full whitespace-normal py-2 text-center leading-snug" />
              </form>
            );
          })}
        </div>

        <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_1fr]">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">What&apos;s inside</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {INSIDE.map((x) => (
                <li key={x.text} className="flex items-start gap-3 text-sm">
                  <span className="brand-gradient grid size-8 shrink-0 place-items-center rounded-lg text-white"><x.icon className="size-4" /></span>
                  <span className="pt-1.5">{x.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border bg-surface p-6 text-sm leading-relaxed text-muted-foreground">
            <h3 className="mb-2 text-base font-bold text-foreground">Good to know</h3>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              <li>Everyone trying the demo shares it, so please don&apos;t type real personal details.</li>
              <li>It is rebuilt every 24 hours, so your changes go away.</li>
              <li>Uploading files, sending email, adding people and changing passwords are turned off.</li>
              <li>You can switch role at any time from the bar at the top of the app.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
