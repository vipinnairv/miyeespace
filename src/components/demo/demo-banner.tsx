import { FlaskConical } from "lucide-react";
import { startDemo } from "@/lib/actions/demo";
import { signOut } from "@/lib/actions/auth";
import { DEMO_ACCOUNTS, DEMO_ROLES, type DemoRole } from "@/lib/demo/config";

/** Shown across the top of the app for people exploring the demo: who they are, switch role, leave. */
export function DemoBanner({ current }: { current: DemoRole | null }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-amber-50 px-4 py-2 text-sm text-amber-950 md:px-8" role="region" aria-label="Demo">
      <span className="flex items-center gap-2 font-medium">
        <FlaskConical className="size-4 text-amber-600" />
        You&apos;re exploring the Demo Incubator with sample data. It resets every day.
      </span>
      <span className="flex flex-wrap items-center gap-1.5 md:ml-auto">
        <span className="text-amber-800">View as:</span>
        {DEMO_ROLES.map((role) =>
          role === current ? (
            <span key={role} className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-semibold text-white" aria-current="true">
              {DEMO_ACCOUNTS[role].label}
            </span>
          ) : (
            <form key={role} action={startDemo}>
              <input type="hidden" name="role" value={role} />
              <button type="submit" className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-xs font-semibold hover:bg-amber-100">
                {DEMO_ACCOUNTS[role].label}
              </button>
            </form>
          ),
        )}
        <form action={signOut}>
          <button type="submit" className="ml-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-amber-800 underline-offset-2 hover:underline">
            Exit demo
          </button>
        </form>
      </span>
    </div>
  );
}
