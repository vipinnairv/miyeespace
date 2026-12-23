import { cn } from "@/lib/utils";

/** An organisation's logo (or initials) with its name and tagline. */
export function OrgBrand({
  name,
  logoUrl,
  tagline,
  size = "sm",
  className,
}: {
  name: string;
  logoUrl?: string | null;
  tagline?: string | null;
  size?: "sm" | "lg";
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const box = size === "lg" ? "size-16 text-xl" : "size-8 text-sm";
  return (
    <div className={cn("flex items-center gap-3", size === "lg" && "flex-col text-center", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote logo from storage, any size
        <img src={logoUrl} alt={`${name} logo`} className={cn(box, "shrink-0 rounded-lg bg-white object-contain p-0.5 shadow-sm")} />
      ) : (
        <div className={cn(box, "brand-gradient grid shrink-0 place-items-center rounded-lg font-bold text-white shadow-sm ring-1 ring-white/30")}>
          {initials}
        </div>
      )}
      <div className="min-w-0 leading-tight">
        <div className={cn("font-bold text-foreground", size === "lg" ? "text-xl" : "truncate text-sm")}>{name}</div>
        {tagline && (
          <div className={cn("text-muted-foreground", size === "lg" ? "mt-1 text-sm" : "truncate text-[11px]")}>{tagline}</div>
        )}
      </div>
    </div>
  );
}
