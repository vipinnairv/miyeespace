import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * A headline figure. Each card in a row takes the next colour (see .stat-card in globals.css);
 * tone="primary" or "accent" pins it to the brand colour or Amber and fills it for emphasis.
 */
export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "default" | "primary" | "accent";
}) {
  const pinned = tone === "primary" ? "var(--primary)" : tone === "accent" ? "var(--tone-amber)" : undefined;
  return (
    <Card
      style={pinned ? ({ "--tone": pinned } as React.CSSProperties) : undefined}
      className={cn(
        "stat-card relative flex flex-col gap-1 overflow-hidden border-t-[3px] p-5",
        "[border-top-color:var(--tone)]",
        tone === "default"
          ? "bg-[linear-gradient(150deg,color-mix(in_srgb,var(--tone)_7%,white)_0%,white_55%)]"
          : "bg-[linear-gradient(150deg,color-mix(in_srgb,var(--tone)_16%,white)_0%,color-mix(in_srgb,var(--tone)_6%,white)_100%)]",
      )}
    >
      <span className="text-xs font-semibold uppercase tracking-wide text-[color-mix(in_srgb,var(--tone)_80%,#0f172a)]">
        {label}
      </span>
      <span className="text-2xl font-bold tabular-nums text-foreground">{value}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </Card>
  );
}
