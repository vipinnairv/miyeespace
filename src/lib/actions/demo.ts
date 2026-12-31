"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrigin } from "@/lib/org";
import { DEMO_ACCOUNTS, DEMO_ROLES, type DemoRole } from "@/lib/demo/config";
import { ensureDemo } from "@/lib/demo/reset";

/** "Try the demo": rebuild the demo if it is stale, then sign in as the chosen role. No sign-up. */
export async function startDemo(formData: FormData) {
  const role = String(formData.get("role") ?? "") as DemoRole;
  if (!DEMO_ROLES.includes(role)) redirect("/demo");
  try {
    await ensureDemo(await getOrigin());
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email: DEMO_ACCOUNTS[role].email });
    if (error || !data.properties?.hashed_token) throw error ?? new Error("no token");
    const supabase = await createClient();
    const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "magiclink" });
    if (otpError) throw otpError;
  } catch (e) {
    console.error("startDemo", e);
    redirect("/demo?error=1");
  }
  redirect("/dashboard");
}
