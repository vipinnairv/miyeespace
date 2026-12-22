import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { requireOrgRole } from "@/lib/auth/session";
import { getOrigin } from "@/lib/org";
import { TIER_LABEL } from "@/lib/domain";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ImportForm } from "@/components/startups/import-form";

export const metadata: Metadata = { title: "Bulk upload startups" };

export default async function ImportStartupsPage() {
  const [profile, origin] = await Promise.all([requireOrgRole("ADMIN"), getOrigin()]);
  const org = profile.organization;
  return (
    <>
      <Link href="/admin/startups" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Startups
      </Link>
      <PageHeader
        title="Bulk upload startups"
        description="Add all your incubatees and their founders at once."
        actions={
          <Button asChild variant="outline">
            <a href="/admin/startups/import/template">
              <Download /> Download template
            </a>
          </Button>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>How it works</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
            <li>Download the template and open it in Excel or Google Sheets.</li>
            <li>
              Add one row per startup. Required: <b>startup_name</b>, <b>founder_name</b>, <b>founder_email</b>.
              Optional: <b>tier</b> ({Object.values(TIER_LABEL).join(", ")}; default Drawing Board),{" "}
              <b>contract_start</b> / <b>contract_end</b> (default: one year from today), <b>monthly_credits</b>{" "}
              (default: your tier credits: {Number(org.credits_drawing_board)} / {Number(org.credits_launchpad)} /{" "}
              {Number(org.credits_liftoff)}). For invoices: <b>tenant_code</b>, <b>legal_name</b>, <b>billing_address</b>,{" "}
              <b>gstin</b>, <b>state</b>, <b>billing_email</b>.
            </li>
            <li>Save as CSV and upload it here. If any row has a problem, nothing is imported and you&apos;ll see what to fix.</li>
            <li>
              Send founders your sign-in link: <code className="rounded bg-surface px-1.5 py-0.5">{origin}/o/{org.slug}</code>.
              Each founder then adds their own team members.
            </li>
          </ol>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Upload</CardTitle>
          <CardDescription>Up to 300 startups per file.</CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>
    </>
  );
}
