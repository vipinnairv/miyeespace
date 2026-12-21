import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAvailableCabins, getTierDefaults } from "@/lib/queries";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { StartupForm } from "@/components/startups/startup-form";

export const metadata: Metadata = { title: "Add startup" };

export default async function NewStartupPage() {
  const [cabins, tierDefaults] = await Promise.all([getAvailableCabins(), getTierDefaults()]);
  return (
    <>
      <Link href="/admin/startups" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Startups
      </Link>
      <PageHeader title="Add startup" description="You can add the founder on the next screen." />
      <Card className="max-w-3xl">
        <CardContent className="pt-5">
          <StartupForm cabins={cabins} tierDefaults={tierDefaults} />
        </CardContent>
      </Card>
    </>
  );
}
