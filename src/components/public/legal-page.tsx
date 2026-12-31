import { COMPANY, isPlaceholder } from "@/lib/company";

export type LegalSection = { id: string; title: string; body: React.ReactNode };

/** A long-form policy page: coloured title band, contents list and numbered sections. */
export function LegalPage({
  eyebrow,
  title,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <>
      <section className="brand-gradient on-dark">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <p className="text-xs font-semibold tracking-widest text-amber-200 uppercase">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-white/75">Last updated {COMPANY.legalUpdated}</p>
        </div>
      </section>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[240px_1fr]">
        <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-xs font-bold tracking-wide text-muted-foreground uppercase">On this page</p>
          <ol className="flex flex-col gap-1.5 border-l-2 border-primary/20 pl-4 text-sm">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-muted-foreground hover:text-primary">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <article className="legal-prose min-w-0">
          <div className="mb-8 rounded-xl border-l-4 border-accent bg-accent-soft/60 p-5 text-sm leading-relaxed">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="mb-10 scroll-mt-24">
              <h2>
                <span className="mr-2 text-primary">{i + 1}.</span>
                {s.title}
              </h2>
              {s.body}
            </section>
          ))}
        </article>
      </div>
    </>
  );
}

/** The Grievance Officer block used at the end of the privacy pages. */
export function GrievanceContact() {
  return (
    <div className="not-prose mt-4 rounded-xl border bg-surface p-5 text-sm">
      <p className="font-bold">Grievance Officer</p>
      <p className="mt-1">{COMPANY.grievanceOfficer.name}</p>
      <p>
        Email:{" "}
        <a href={`mailto:${COMPANY.grievanceOfficer.email}`} className="font-semibold text-primary hover:underline">
          {COMPANY.grievanceOfficer.email}
        </a>
      </p>
      <p className="mt-1 text-muted-foreground">
        {COMPANY.product}, maintained by {COMPANY.operator}
        {!isPlaceholder(COMPANY.address) && `, ${COMPANY.address}`}
      </p>
    </div>
  );
}
