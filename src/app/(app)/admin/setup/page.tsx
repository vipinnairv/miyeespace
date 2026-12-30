import type { Metadata } from "next";
import { requireOrgRole } from "@/lib/auth/session";
import { getOrigin } from "@/lib/org";
import { getAdminSetup } from "@/lib/setup";
import { ADMIN_STEPS } from "@/lib/setup-steps";
import { PageHeader } from "@/components/layout/page-header";
import { SetupWizard } from "@/components/setup/setup-wizard";

export const metadata: Metadata = { title: "Setup guide" };

export default async function SetupPage() {
  const profile = await requireOrgRole("ADMIN");
  const [auto, origin] = await Promise.all([getAdminSetup(profile), getOrigin()]);
  return (
    <>
      <PageHeader
        title="Setup guide"
        description="Set up your incubator step by step. Steps tick themselves as you add things; you can do them in any order and come back any time."
      />
      <SetupWizard steps={ADMIN_STEPS} auto={auto} scope={`admin:${profile.org_id}`} userId={profile.id} signInLink={`${origin}/o/${profile.organization.slug}`} />
    </>
  );
}
