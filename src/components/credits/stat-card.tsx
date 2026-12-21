import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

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
  return (
    <Card
      className={cn(
        "flex flex-col gap-1 p-5",
        tone === "primary" && "border-primary/30 bg-primary-soft",
        tone === "accent" && "border-accent/50 bg-accent-soft",
      )}
    >
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={cn("text-2xl font-bold tabular-nums", tone === "primary" && "text-primary", tone === "accent" && "text-accent-foreground")}>
        {value}
      </span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </Card>
  );
}
