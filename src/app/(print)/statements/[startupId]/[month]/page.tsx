import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { formatINR, getStatement, statementNumber } from "@/lib/billing";
import { TIER_LABEL } from "@/lib/domain";
import { addDays, addMonths, formatCredits, formatDate, formatMonth, formatTime, todayIST } from "@/lib/utils";
import { PrintButton } from "@/components/billing/print-button";

type Params = { startupId: string; month: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { startupId, month } = await params;
  return { title: `Statement ${statementNumber(startupId, `${month}-01`)}` };
}

export default async function StatementPage({ params }: { params: Promise<Params> }) {
  const [{ startupId, month: ym }, profile] = await Promise.all([params, requireProfile()]);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) notFound();
  // Admins see every statement; founders only their own startup's.
  if (!(profile.role === "ADMIN" || (profile.role === "FOUNDER" && profile.startup_id === startupId))) notFound();

  const month = `${ym}-01`;
  const s = await getStatement(startupId, month);
  if (!s) notFound();
  const org = profile.organization;
  const gstRate = Number(org?.gst_rate ?? 0);
  const subtotal = s.lines.length === 0 ? 0 : s.totalAmount;
  const gst = subtotal === null || gstRate === 0 ? 0 : Math.round(subtotal * gstRate) / 100;
  const total = subtotal === null ? null : Math.round((subtotal + gst) * 100) / 100;
  const orgAddress = [org?.address, org?.city].filter(Boolean).join(", ");
  const periodEnd = addDays(addMonths(month, 1), -1);
  const backHref = profile.role === "ADMIN" ? `/admin/billing?month=${ym}` : `/credits?month=${ym}`;
  const ist = (d: string) => formatDate(`${d}T12:00:00+05:30`);

  return (
    <div className="mx-auto max-w-[210mm]">
      <div className="mb-4 flex items-center justify-between px-4 print:hidden">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back
        </Link>
        <PrintButton />
      </div>

      {/* Black-and-white statement sheet */}
      <article className="bg-white px-10 py-12 text-[13px] leading-relaxed text-black shadow-sm print:px-0 print:py-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-6">
          <div className="flex items-start gap-4">
            {org?.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element -- printed in black and white
              <img src={org.logo_url} alt="" className="size-14 object-contain grayscale" />
            )}
            <div>
              <div className="text-lg font-bold">{org?.name ?? "MiyeeSpace"}</div>
              {org?.tagline && <div className="text-neutral-600">{org.tagline}</div>}
              {orgAddress && <div className="text-neutral-600">{orgAddress}</div>}
              {gstRate > 0 && org?.gstin && <div className="text-neutral-600">GSTIN: {org.gstin}</div>}
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold uppercase tracking-wide">Statement</div>
            <div className="font-mono">{s.number}</div>
            {s.provisional && <div className="mt-1 text-xs font-bold uppercase">Provisional: month in progress</div>}
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 py-6">
          <div>
            <div className="text-xs font-bold uppercase text-neutral-500">Billed to</div>
            <div className="font-bold">{s.startup.name}</div>
            <div>{TIER_LABEL[s.startup.tier]} tier</div>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold uppercase text-neutral-500">Period</div>
            <div className="font-bold">{formatMonth(month)}</div>
            <div>
              {ist(month)} to {ist(periodEnd)}
            </div>
            <div className="mt-2 text-xs text-neutral-500">Issued {ist(todayIST())}</div>
          </div>
        </section>

        <section className="border border-black">
          <div className="border-b border-black bg-neutral-100 px-4 py-2 text-xs font-bold uppercase print:bg-white">
            Free credit summary
          </div>
          <dl className="grid grid-cols-3 divide-x divide-black">
            {[
              ["Monthly allowance", s.credits.allocated],
              ["Used", s.credits.used],
              ["Remaining", s.credits.balance],
            ].map(([label, value]) => (
              <div key={label as string} className="px-4 py-3">
                <dt className="text-xs text-neutral-600">{label}</dt>
                <dd className="text-base font-bold tabular-nums">{formatCredits(value as number)} credits</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-8">
          <h2 className="mb-2 text-xs font-bold uppercase">Overage charges</h2>
          {s.lines.length > 0 ? (
            <table className="w-full border-collapse tabular-nums">
              <thead>
                <tr className="border-y border-black text-left text-xs uppercase">
                  <th className="py-2 pr-2 font-bold">Date</th>
                  <th className="py-2 pr-2 font-bold">Space</th>
                  <th className="py-2 pr-2 font-bold">Time</th>
                  <th className="py-2 pr-2 text-right font-bold">Hours</th>
                  <th className="py-2 pr-2 text-right font-bold">Credits</th>
                  <th className="py-2 pr-2 text-right font-bold">Overage</th>
                  <th className="py-2 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {s.lines.map((l) => (
                  <tr key={l.bookingId} className="border-b border-neutral-300">
                    <td className="py-2 pr-2 whitespace-nowrap">{formatDate(l.startsAt)}</td>
                    <td className="py-2 pr-2">{l.spaceName}</td>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      {formatTime(l.startsAt)} – {formatTime(l.endsAt)}
                    </td>
                    <td className="py-2 pr-2 text-right">{formatCredits(l.hours)}</td>
                    <td className="py-2 pr-2 text-right">{formatCredits(l.creditsUsed)}</td>
                    <td className="py-2 pr-2 text-right">{formatCredits(l.overageCredits)}</td>
                    <td className="py-2 text-right">{l.amount === null ? "—" : formatINR(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-black">
                  <td colSpan={5} className="py-3 pr-2 text-right">
                    {s.rate === null ? "Rate not yet set" : `${formatCredits(s.totalOverageCredits)} credits × ${formatINR(s.rate)}`}
                  </td>
                  <td className="py-3 pr-2 text-right font-bold">{formatCredits(s.totalOverageCredits)}</td>
                  <td className="py-3 text-right text-base font-bold">
                    {s.totalAmount === null ? "—" : formatINR(s.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          ) : (
            <p className="border-y border-black py-4">No overage this month. All bookings were covered by free credits.</p>
          )}
        </section>

        <section className="mt-8 flex flex-col items-end gap-2">
          {gstRate > 0 && subtotal !== null && (
            <dl className="w-72 text-sm tabular-nums">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatINR(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>GST @ {gstRate}%</dt>
                <dd>{formatINR(gst)}</dd>
              </div>
            </dl>
          )}
          <div className="w-72 border-2 border-black px-4 py-3">
            <div className="flex justify-between text-xs font-bold uppercase">
              <span>Total payable</span>
            </div>
            <div className="text-right text-2xl font-bold tabular-nums">
              {total === null ? "To be confirmed" : formatINR(total)}
            </div>
          </div>
        </section>

        <footer className="mt-12 border-t border-neutral-300 pt-4 text-xs text-neutral-600">
          Overage is charged only for confirmed bookings that went beyond the month&apos;s free credits. Cancelled and
          rejected bookings are not billed.{" "}
          {gstRate === 0 && "No GST is charged. "}
          Questions: contact the {org?.name ?? "facility"} team{org?.contact_email ? ` at ${org.contact_email}` : ""}.
        </footer>
      </article>
    </div>
  );
}
