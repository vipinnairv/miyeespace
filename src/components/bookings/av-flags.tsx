import { Mic, Projector, Speaker } from "lucide-react";
import { readAv } from "@/lib/domain";

export function AvFlags({ value }: { value: unknown }) {
  const av = readAv(value);
  const items = [
    av.av && { key: "av", label: "AV setup", Icon: Speaker },
    av.mic && { key: "mic", label: "Mic", Icon: Mic },
    av.projector && { key: "projector", label: "Projector", Icon: Projector },
  ].filter(Boolean) as { key: string; label: string; Icon: typeof Mic }[];

  if (items.length === 0) return <span className="text-xs text-muted-foreground">No AV needed</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(({ key, label, Icon }) => (
        <span key={key} className="inline-flex items-center gap-1 rounded-md bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
          <Icon className="size-3.5" /> {label}
        </span>
      ))}
    </div>
  );
}
