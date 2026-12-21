import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL } from "@/lib/domain";
import type { Enums } from "@/types/database.types";

const VARIANT = {
  AUTO_APPROVED: "success",
  APPROVED: "success",
  PENDING_APPROVAL: "accent",
  REJECTED: "danger",
  CANCELLED: "muted",
} as const;

export function StatusBadge({ status }: { status: Enums<"booking_status"> }) {
  return <Badge variant={VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function OverageBadge() {
  return (
    <Badge variant="outline" className="border-accent text-accent-foreground" title="Billed beyond free credits">
      Overage
    </Badge>
  );
}
