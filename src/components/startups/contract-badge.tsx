import { Badge } from "@/components/ui/badge";

export function ContractBadge({ status }: { status: "active" | "upcoming" | "ended" }) {
  if (status === "active") return <Badge variant="success">Active</Badge>;
  if (status === "upcoming") return <Badge variant="default">Starts soon</Badge>;
  return <Badge variant="muted">Ended</Badge>;
}
