import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Coins,
  FileText,
  KeyRound,
  Landmark,
  LockKeyhole,
  MapPin,
  Palette,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: { absolute: "MiyeeSpace · Workspace and incubation management" },
  description:
    "Meeting room booking, free credits, seat allotments, monthly invoices and MIS reports for incubators and co-working spaces in India.",
};

const FEATURES = [
  { icon: CalendarDays, hue: "bg-blue-100 text-blue-700", title: "Room booking & calendar", text: "Startups book meeting rooms, cabins and halls in seconds. A live calendar shows who has what, and double bookings are impossible." },
  { icon: Coins, hue: "bg-amber-100 text-amber-700", title: "Free credits, then billing", text: "Every startup gets its monthly free credits. Once they are used up, extra hours are charged in rupees automatically." },
  { icon: MapPin, hue: "bg-teal-100 text-teal-700", title: "Buildings, seats & plans", text: "Set up each building, its seat plans and rent. Allot workstations and cabins to startups with start and end dates." },
  { icon: FileText, hue: "bg-rose-100 text-rose-700", title: "Monthly invoices", text: "Rent and meeting-room invoices drafted for you each month, numbered on issue, with a printable PDF and Excel export." },
  { icon: BarChart3, hue: "bg-emerald-100 text-emerald-700", title: "MIS reports", text: "Occupancy, vacancy loss, room utilisation, peak hours, revenue against invoices and contracts ending soon, in Excel too." },
  { icon: Palette, hue: "bg-violet-100 text-violet-700", title: "Your own brand", text: "Your logo, colours and welcome message on your own sign-in page, shared with every startup and team member." },
];

const ROLES = [
  { icon: Landmark, title: "Incubator admins", text: "Approve bookings, manage startups and people, issue invoices and read the reports." },
  { icon: Users, title: "Staff", text: "Book rooms for the organisation, a startup or a visiting guest." },
  { icon: KeyRound, title: "Founders", text: "Book rooms, watch free credits, add team members and see invoices." },
];

export default function HomePage() {
  return (
    <>
      <section className="brand-gradient on-dark">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
          <div className="flex flex-col gap-6">
            <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
              Made in India · data hosted in Mumbai
            </span>
            <h1 className="text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
              Run your incubator&apos;s spaces without spreadsheets.
            </h1>
            <p className="max-w-xl text-lg text-white/85">
              MiyeeSpace brings meeting rooms, seats, free credits, invoices and MIS reports together for incubators and
              co-working spaces.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" variant="accent">
                <Link href="/request-access">Request access <ArrowRight /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/40 bg-white/10 text-white hover:bg-white/20">
                <Link href="/demo">Try the demo, no sign-up</Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4" aria-hidden>
            {[
              ["Seat occupancy", "86%", "bg-sky-300"],
              ["Room use this month", "64%", "bg-emerald-300"],
              ["Free credits left", "120", "bg-amber-300"],
              ["Invoices issued", "₹4.2 L", "bg-rose-300"],
            ].map(([label, value, bar]) => (
              <div key={label} className="rounded-xl bg-white/12 p-5 shadow-lg ring-1 ring-white/15 backdrop-blur">
                <span className={`mb-4 block h-1.5 w-10 rounded-full ${bar}`} />
                <div className="text-xs font-semibold tracking-wide text-white/75 uppercase">{label}</div>
                <div className="mt-1 text-2xl font-bold">{value}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight">Everything your facility team does, in one app</h2>
          <p className="mt-3 text-muted-foreground">From the first booking to the month-end invoice and the board report.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
              <span className={`mb-4 grid size-11 place-items-center rounded-lg ${f.hue}`}>
                <f.icon className="size-5" />
              </span>
              <h3 className="text-base font-bold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-surface">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">One place for everyone at your incubator</h2>
            <p className="mt-3 text-muted-foreground">Each person sees only what their role needs.</p>
            <ul className="mt-8 flex flex-col gap-5">
              {ROLES.map((r) => (
                <li key={r.title} className="flex gap-4">
                  <span className="brand-gradient grid size-10 shrink-0 place-items-center rounded-lg text-white">
                    <r.icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-bold">{r.title}</h3>
                    <p className="text-sm text-muted-foreground">{r.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border bg-card p-8 shadow-sm">
            <span className="mb-4 grid size-11 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <ShieldCheck className="size-5" />
            </span>
            <h2 className="text-2xl font-bold tracking-tight">Your data stays yours</h2>
            <ul className="mt-5 flex flex-col gap-3 text-sm">
              {[
                "Stored in India, in Mumbai, on encrypted servers.",
                "Each organisation sees only its own data, enforced by the database itself.",
                "Built to follow India's Digital Personal Data Protection Act, 2023.",
                "No advertising, no selling of data, no tracking cookies.",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <LockKeyhole className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  {t}
                </li>
              ))}
            </ul>
            <Link href="/data-protection" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              How we protect personal data <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="brand-gradient on-dark flex flex-col items-start justify-between gap-6 rounded-2xl p-10 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold">Bring MiyeeSpace to your incubator</h2>
            <p className="mt-2 text-white/85">Tell us about your buildings and startups. We set everything up for you.</p>
          </div>
          <Button asChild size="lg" variant="accent">
            <Link href="/request-access">Request access <ArrowRight /></Link>
          </Button>
        </div>
      </section>
    </>
  );
}
