import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Database, HeartHandshake, Lightbulb, Mail, MapPin, Phone, ShieldCheck, Sparkles } from "lucide-react";
import { COMPANY, isPlaceholder } from "@/lib/company";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "About" };

const VALUES = [
  { icon: Sparkles, hue: "bg-amber-100 text-amber-700", title: "Simple first", text: "If a facility manager needs training to use a screen, we have not finished designing it." },
  { icon: ShieldCheck, hue: "bg-emerald-100 text-emerald-700", title: "Trust with data", text: "Data stays in India, each organisation's data is walled off, and it is never sold or shared." },
  { icon: HeartHandshake, hue: "bg-rose-100 text-rose-700", title: "Free for the community", text: "No licence fee and no profit. It exists to help incubators, startups and the people who run them." },
  { icon: Lightbulb, hue: "bg-violet-100 text-violet-700", title: "Startups at the centre", text: "Less admin for the incubator means more time and space for the founders it supports." },
];

export default function AboutPage() {
  const c = COMPANY;
  const initials = c.maker.name
    .replace(/[[\]]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const contact = [
    !isPlaceholder(c.address) && { icon: MapPin, text: c.address },
    !isPlaceholder(c.email) && { icon: Mail, text: c.email, href: `mailto:${c.email}` },
    !isPlaceholder(c.phone) && { icon: Phone, text: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}` },
  ].filter(Boolean) as { icon: typeof MapPin; text: string; href?: string }[];

  return (
    <>
      <section className="brand-gradient on-dark">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
          <p className="text-xs font-semibold tracking-widest text-amber-200 uppercase">About</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">A free tool for the incubation community</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85">
            {c.product} is {c.nature}. It helps incubators and co-working spaces spend less time on bookings, spreadsheets
            and invoices, and more time on their startups.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Why {c.product} exists</h2>
          <div className="mt-5 flex flex-col gap-4 leading-relaxed text-muted-foreground">
            <p>
              Incubators in India run busy buildings: workstations and cabins rented to startups, meeting rooms shared by
              dozens of teams, free credits that run out, and month-end invoices that take days to prepare.
            </p>
            <p>
              Most of this still lives in spreadsheets, emails and phone calls. Rooms get double-booked, credits are counted by
              hand, and the management team waits weeks for an occupancy report.
            </p>
            <p>
              {c.product} puts it all in one place. Startups book rooms themselves, credits and charges are worked out
              automatically, invoices are drafted every month, and reports are ready whenever you need them.
            </p>
            <p>
              It is a learning project, not a business. There is no company, no sales team and no profit motive: just
              software built in spare time, shared freely, and improved from your feedback.
            </p>
          </div>
        </div>

        {c.maker.name && (
          <div className="rounded-2xl border bg-card p-8 shadow-sm">
            <div className="flex items-center gap-4">
              <span className="brand-gradient grid size-16 shrink-0 place-items-center rounded-full text-xl font-bold text-white">
                {initials || "?"}
              </span>
              <div>
                <p className="text-lg font-bold">{c.maker.name}</p>
                <p className="text-sm text-muted-foreground">{c.maker.role}</p>
              </div>
            </div>
            <p className="mt-6 leading-relaxed text-muted-foreground">{c.maker.bio}</p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              <a href={c.maker.linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                LinkedIn <ArrowRight className="size-4" />
              </a>
            </div>
          </div>
        )}
      </section>

      <section className="bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">What we stand for</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => (
              <div key={v.title} className="rounded-xl border bg-card p-6 shadow-sm">
                <span className={`mb-4 grid size-11 place-items-center rounded-lg ${v.hue}`}>
                  <v.icon className="size-5" />
                </span>
                <h3 className="font-bold">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{v.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-20 sm:px-6">
        <h2 className="text-center text-3xl font-bold tracking-tight">Pricing</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
          {c.product} is free to use, under a free licence. There is no licence fee, no subscription and no charge per user.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border-2 border-primary bg-card p-8 shadow-sm">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">Software licence</p>
            <p className="mt-2 text-4xl font-bold">Free</p>
            <p className="mt-1 text-sm text-muted-foreground">No charges, for every incubator</p>
            <ul className="mt-6 flex flex-col gap-2 text-sm">
              {["Every feature included", "Unlimited startups, rooms and bookings", "Floor maps, invoices and reports", "Updates as the software improves"].map((x) => (
                <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border bg-card p-8 shadow-sm">
            <span className="mb-4 grid size-11 place-items-center rounded-lg bg-sky-100 text-sky-700"><Database className="size-5" /></span>
            <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">The only cost</p>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              Running the software needs a database to store your data and a service for secure sign-in. If your
              organisation&apos;s usage goes beyond the providers&apos; free allowance, that cost is passed on{" "}
              <strong className="text-foreground">at actual cost, with no margin and no profit</strong>. You see the
              provider&apos;s bill, and nothing is added to it.
            </p>
          </div>
        </div>
      </section>

      <section id="support" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-20 sm:px-6">
        <div className="rounded-2xl bg-surface p-8 md:p-10">
          <span className="mb-4 grid size-11 place-items-center rounded-lg bg-rose-100 text-rose-700"><HeartHandshake className="size-5" /></span>
          <h2 className="text-2xl font-bold tracking-tight">Support the community</h2>
          <div className="mt-3 flex max-w-3xl flex-col gap-3 leading-relaxed text-muted-foreground">
            <p>
              {c.product} is built to help the incubation community and the people who create tools for it. If you like the
              software and want to help keep it going, you can support it. Contributions are entirely voluntary and never
              needed to use {c.product}.
            </p>
            <p>
              Please note: {c.product} is not a company, trust or registered NGO, so contributions are not tax-deductible and
              no tax receipt can be issued.
            </p>
            <div className="rounded-xl border border-dashed bg-card p-5 text-sm">
              <p className="font-semibold text-foreground">Bank / UPI details</p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
                {["Account name", "Bank and branch", "Account number", "IFSC", "UPI ID"].map((label) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-muted-foreground/60">Not added yet</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-amber-800">
                <strong>Note:</strong> still working out how to add payment details. Until then, thank you for your interest.
              </p>
            </div>
            <p>
              Sharing feedback, reporting a problem or telling another incubator about {c.product} helps just as much.
              {!isPlaceholder(c.email) && <> Write to <a href={`mailto:${c.email}`} className="font-semibold text-primary hover:underline">{c.email}</a>.</>}
            </p>
          </div>
        </div>
      </section>

      <section id="contact" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="grid gap-8 rounded-2xl border bg-card p-8 shadow-sm md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Get in touch</h2>
            <p className="mt-2 text-muted-foreground">
              Want to use {c.product} at your incubator, or have feedback or a question? Replies usually come within a few days.
            </p>
            {contact.length > 0 && (
              <ul className="mt-5 flex flex-col gap-2 text-sm">
                {contact.map((x) => (
                  <li key={x.text} className="flex items-start gap-2">
                    <x.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                    {x.href ? <a href={x.href} className="hover:underline">{x.text}</a> : x.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button asChild size="lg">
            <Link href="/request-access">Send an enquiry <ArrowRight /></Link>
          </Button>
        </div>
      </section>
    </>
  );
}
