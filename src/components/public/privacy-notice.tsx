import Link from "next/link";
import { ShieldCheck } from "lucide-react";

/** The short DPDP notice shown above forms that collect personal data. */
export function PrivacyNotice({ purpose }: { purpose: string }) {
  return (
    <p className="flex gap-2 rounded-md bg-muted px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
      <span>
        We use these details only {purpose}. They are stored in India and never sold. By sending, you agree to this use under
        the DPDP Act, 2023; you can withdraw at any time. See our{" "}
        <Link href="/privacy" className="font-semibold text-primary hover:underline">Privacy Policy</Link> and{" "}
        <Link href="/data-protection" className="font-semibold text-primary hover:underline">your rights</Link>.
      </span>
    </p>
  );
}
