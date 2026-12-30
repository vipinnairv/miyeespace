import type { Metadata } from "next";
import { requireOrgRole } from "@/lib/auth/session";
import { loadDocItems } from "@/lib/document-queries";
import { todayIST } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentChecklist } from "@/components/documents/checklist";

export const metadata: Metadata = { title: "Documents" };

export default async function FounderDocumentsPage() {
  const profile = await requireOrgRole("FOUNDER");
  if (!profile.startup_id) return null;
  const items = await loadDocItems(profile.startup_id, profile.id);
  return (
    <>
      <PageHeader
        title="Documents"
        description={`Upload your company's KYC and agreement documents for ${profile.organization.name}. Only their admins and you can open these files.`}
      />
      <Card>
        <CardHeader>
          <CardTitle>Your checklist</CardTitle>
          <CardDescription>
            PDF, images, Word, Excel, PowerPoint, CAD or ZIP, up to 10 MB each. Once the team verifies a document it is
            locked; ask them if it needs changing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DocumentChecklist startupId={profile.startup_id} items={items} today={todayIST()} isAdmin={false} />
        </CardContent>
      </Card>
    </>
  );
}
