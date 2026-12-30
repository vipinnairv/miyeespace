"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, Lightbulb, Mail, Rocket, X } from "lucide-react";
import type { Enums } from "@/types/database.types";
import { helpFor } from "@/lib/help";
import { Button } from "@/components/ui/button";

/** "Help" in the top bar: a side panel explaining the page you're on. */
export function HelpPanel({ role, supportEmail }: { role: Enums<"user_role">; supportEmail?: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const topic = helpFor(pathname, role);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };

  return (
    <>
      <Button ref={opener} variant="outline" size="sm" onClick={() => setOpen(true)} aria-label="Help" aria-haspopup="dialog" aria-expanded={open}>
        <CircleHelp /> <span className="hidden sm:inline">Help</span>
      </Button>
      {/* Rendered on <body>: the header's backdrop blur would otherwise trap a fixed panel inside it */}
      {open &&
        createPortal(
        <div className="fixed inset-0 z-50 flex justify-end">
          <button type="button" aria-label="Close help" className="absolute inset-0 bg-slate-950/30 backdrop-blur-[1px]" onClick={close} />
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            tabIndex={-1}
            className="relative flex h-full w-full max-w-md flex-col overflow-y-auto bg-card shadow-2xl outline-none"
          >
            <div aria-hidden className="rainbow-bar h-1 shrink-0" />
            <div className="flex items-start gap-3 border-b px-5 py-4">
              <span className="brand-gradient grid size-9 shrink-0 place-items-center rounded-lg text-white">
                <CircleHelp className="size-5" />
              </span>
              <div className="flex-1">
                <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Help for this page</div>
                <h2 id="help-title" className="text-lg font-bold">
                  {topic?.title ?? "Help"}
                </h2>
              </div>
              <Button variant="ghost" size="icon" aria-label="Close help" onClick={close}>
                <X />
              </Button>
            </div>
            <div className="flex flex-1 flex-col gap-5 px-5 py-5 text-sm">
              <p className="text-base text-foreground/90">{topic?.about ?? "Use the menu on the left to move around. Each page has its own help here."}</p>
              {topic?.steps?.map((g) => (
                <section key={g.title}>
                  <h3 className="mb-2 font-semibold">{g.title}</h3>
                  <ol className="flex flex-col gap-2">
                    {g.items.map((it, i) => (
                      <li key={i} className="flex gap-2.5">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">{i + 1}</span>
                        <span>{it}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
              {!!topic?.tips?.length && (
                <section className="rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-amber-950">
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-semibold">
                    <Lightbulb className="size-4" /> Good to know
                  </h3>
                  <ul className="flex list-disc flex-col gap-1 pl-5">
                    {topic.tips.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </section>
              )}
              {!!topic?.related?.length && (
                <section>
                  <h3 className="mb-2 font-semibold">Related</h3>
                  <div className="flex flex-wrap gap-2">
                    {topic.related.map((r) => (
                      <Button key={r.href} asChild variant="outline" size="sm">
                        <Link href={r.href}>{r.label}</Link>
                      </Button>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <div className="flex flex-col gap-2 border-t bg-muted/40 px-5 py-4 text-sm">
              {role === "ADMIN" && pathname !== "/admin/setup" && (
                <Link href="/admin/setup" className="flex items-center gap-2 font-semibold text-primary hover:underline">
                  <Rocket className="size-4" /> Open the setup guide
                </Link>
              )}
              {supportEmail && (
                <a href={`mailto:${supportEmail}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                  <Mail className="size-4" /> Still stuck? Email {supportEmail}
                </a>
              )}
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
