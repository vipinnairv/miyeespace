import { cn } from "@/lib/utils";

/*
 * Small server-rendered charts for the reports (no chart library).
 * Colours follow the data-viz reference palette: categorical slots 1–3 for
 * revenue sources (validated as a set), one blue ramp for magnitude.
 * Every mark has a hover tooltip; every chart sits above a table with the
 * same numbers, so nothing depends on colour alone.
 */
export const SERIES = { blue: "#257de0", orange: "#f47230", aqua: "#00b894" } as const;
const RAMP = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];

function Tip({ children, align = "center" }: { children: React.ReactNode; align?: "center" | "end" }) {
  return (
    <span
      role="tooltip"
      className={cn(
        "pointer-events-none absolute bottom-full z-20 mb-2 hidden whitespace-nowrap rounded-md border bg-card px-2.5 py-1.5 text-xs text-foreground shadow-md group-hover:block group-focus-visible:block",
        align === "center" ? "left-1/2 -translate-x-1/2" : "right-0",
      )}
    >
      {children}
    </span>
  );
}

export type StackSeries = { key: string; label: string; color: string };
export type StackDatum = { label: string; values: Record<string, number>; note?: string };

/** Vertical bars over time; one series, or stacked series with a legend. */
export function BarTrend({
  data,
  series,
  format,
  max,
  height = 180,
  caption,
}: {
  data: StackDatum[];
  series: StackSeries[];
  format: (n: number) => string;
  /** Fixed top of the scale (e.g. 100 for %); defaults to the largest total. */
  max?: number;
  height?: number;
  caption: string;
}) {
  const totals = data.map((d) => series.reduce((s, x) => s + (d.values[x.key] ?? 0), 0));
  const top = max ?? Math.max(...totals, 0);
  const last = totals.length - 1;
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="sr-only">{caption}</figcaption>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden>
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="relative" style={{ height }}>
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-border" aria-hidden />
        {max != null && (
          <span className="absolute -top-2 right-0 bg-card pl-1 text-[10px] text-muted-foreground" aria-hidden>
            {format(max)}
          </span>
        )}
        <div className="absolute inset-0 flex items-end gap-[6px] border-b border-border">
          {data.map((d, i) => {
            const total = totals[i]!;
            const h = top > 0 ? (total / top) * 100 : 0;
            return (
              <div key={d.label} tabIndex={0} className="group relative flex h-full flex-1 items-end justify-center outline-none">
                <div className="flex w-full max-w-10 flex-col-reverse gap-[2px]" style={{ height: `${h}%` }}>
                  {series.map((s, si) => {
                    const v = d.values[s.key] ?? 0;
                    if (v <= 0 || total <= 0) return null;
                    const isTop = series.slice(si + 1).every((x) => (d.values[x.key] ?? 0) <= 0);
                    return (
                      <div
                        key={s.key}
                        className={cn("w-full", isTop && "rounded-t")}
                        style={{ flexGrow: v, flexBasis: 0, minHeight: 2, background: s.color }}
                      />
                    );
                  })}
                </div>
                {i === last && total > 0 && (
                  <span className="absolute mb-1 text-[11px] font-semibold tabular-nums" style={{ bottom: `${h}%` }}>
                    {format(total)}
                  </span>
                )}
                <Tip align={i >= data.length * 0.7 ? "end" : "center"}>
                  <span className="font-semibold">{d.label}</span>
                  {series.length > 1 ? (
                    series.map((s) => (
                      <span key={s.key} className="flex items-center gap-1.5">
                        <span className="size-2 rounded-sm" style={{ background: s.color }} />
                        {s.label}: {format(d.values[s.key] ?? 0)}
                      </span>
                    ))
                  ) : (
                    <span className="block">{format(total)}</span>
                  )}
                  {series.length > 1 && <span className="block font-semibold">Total: {format(total)}</span>}
                  {d.note && <span className="block text-muted-foreground">{d.note}</span>}
                </Tip>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex gap-[6px]" aria-hidden>
        {data.map((d) => (
          <span key={d.label} className="flex-1 truncate text-center text-[10px] text-muted-foreground">
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Horizontal bars, one row per item: label, bar, value. */
export function HBars({
  rows,
  max,
  format,
  caption,
}: {
  rows: { label: string; sub?: string; value: number; tip?: string }[];
  max?: number;
  format: (n: number) => string;
  caption: string;
}) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 0);
  return (
    <figure>
      <figcaption className="sr-only">{caption}</figcaption>
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={r.label + (r.sub ?? "")} tabIndex={0} className="group relative grid grid-cols-[minmax(8rem,14rem)_1fr_4.5rem] items-center gap-3 text-sm outline-none">
            <span className="truncate">
              {r.label}
              {r.sub && <span className="block truncate text-xs text-muted-foreground">{r.sub}</span>}
            </span>
            <span className="h-3 rounded-r bg-muted/60">
              <span
                className="block h-full rounded-r"
                style={{ width: `${top > 0 ? Math.min((r.value / top) * 100, 100) : 0}%`, minWidth: r.value > 0 ? 2 : 0, background: SERIES.blue }}
              />
            </span>
            <span className="text-right font-semibold tabular-nums">{format(r.value)}</span>
            {r.tip && <Tip>{r.tip}</Tip>}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Weekday × hour grid, one blue ramp light → dark. */
export function Heatmap({
  rows,
  cols,
  values,
  format,
  caption,
}: {
  rows: readonly string[];
  cols: string[];
  values: number[][];
  format: (n: number) => string;
  caption: string;
}) {
  const max = Math.max(...values.flat(), 0);
  const step = (v: number) => (v <= 0 || max <= 0 ? null : RAMP[Math.min(RAMP.length - 1, Math.floor((v / max) * RAMP.length))]!);
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="sr-only">{caption}</figcaption>
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-[2px] text-[10px]">
          <thead>
            <tr>
              <th />
              {cols.map((c) => (
                <th key={c} className="px-0.5 font-normal text-muted-foreground">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={r}>
                <th className="pr-2 text-right font-semibold text-muted-foreground">{r}</th>
                {cols.map((c, ci) => {
                  const v = values[ri]?.[ci] ?? 0;
                  const bg = step(v);
                  return (
                    <td key={c} tabIndex={0} className="group relative p-0 outline-none">
                      <span className="block h-7 w-9 rounded-[3px] border border-border/60" style={{ background: bg ?? "transparent" }} />
                      <Tip align={ci >= cols.length * 0.7 ? "end" : "center"}>
                        {r} {c}: {format(v)}
                      </Tip>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-2 text-[10px] text-muted-foreground" aria-hidden>
        Less
        {RAMP.map((c) => (
          <span key={c} className="h-2.5 w-5 rounded-sm" style={{ background: c }} />
        ))}
        More
      </div>
    </figure>
  );
}

/** A thin progress meter for a percentage (occupancy, utilisation). */
export function Meter({ value, label }: { value: number | null; label: string }) {
  if (value == null) return <span className="text-muted-foreground">Not set</span>;
  return (
    <span className="flex items-center justify-end gap-2" title={label}>
      <span className="hidden h-2 w-16 rounded-full bg-muted sm:block">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(value, 100)}%`, background: SERIES.blue }} />
      </span>
      <span className="w-12 text-right tabular-nums">{Math.round(value)}%</span>
    </span>
  );
}
