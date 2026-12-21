"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setEnquiryStatus } from "@/lib/actions/enquiries";
import { Select } from "@/components/ui/input";

const OPTIONS = [
  ["NEW", "New"],
  ["CONTACTED", "Contacted"],
  ["CONVERTED", "Converted"],
  ["DECLINED", "Declined"],
] as const;

export function EnquiryStatus({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <Select
      aria-label="Enquiry status"
      defaultValue={status}
      disabled={pending}
      className="h-8 w-36 text-xs"
      onChange={(e) =>
        start(async () => {
          const r = await setEnquiryStatus(id, e.target.value as (typeof OPTIONS)[number][0]);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
        })
      }
    >
      {OPTIONS.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </Select>
  );
}
