import type { Metadata } from "next";
import Link from "next/link";
import { Download, ExternalLink } from "lucide-react";
import { requireOrgRole } from "@/lib/auth/session";
import { getOrigin } from "@/lib/org";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyLink } from "@/components/orgs/copy-link";
import { OrgSettingsForm } from "@/components/orgs/org-settings-form";

export const metadata: Metadata = { title: "Settings & branding" };

export default async function OrgSettingsPage() {
  const [profile, origin] = await Promise.all([requireOrgRole("ADMIN"), getOrigin()]);
  const org = profile.organization;
  return (
    <>
      <PageHeader
        title="Settings & branding"
        description="Your sign-in page, contact details, tier credits and statements."
        actions={
          <Link href={`/o/${org.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            Preview login page <ExternalLink className="size-4" />
          </Link>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Share these links</CardTitle>
          <CardDescription>
            Send the sign-in link to your startups and staff. New startups can ask to join with the second link; you
            approve them under Join requests.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <CopyLink label="Sign-in page" url={`${origin}/o/${org.slug}`} />
          <CopyLink label="Startup join request" url={`${origin}/o/${org.slug}/join`} />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-5">
          <OrgSettingsForm org={org} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Download backup</CardTitle>
          <CardDescription>
            All your records in one Excel file: startups, bookings, invoices, payments and the rest. Uploaded files (KYC
            documents, photos, floor plans) are not included. It holds personal and financial details, so keep it safe.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <a href="/api/backup" download>
              <Download /> Download backup
            </a>
          </Button>
        </CardContent>
      </Card>
    </>
  );
}
