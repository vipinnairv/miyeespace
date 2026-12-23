import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brandStyle, getPublicOrg } from "@/lib/org";
import { OrgBrand } from "@/components/layout/org-brand";
import { JoinForm } from "@/components/public/join-form";
import { SiteFooterLinks } from "@/components/public/legal-links";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const org = await getPublicOrg((await params).slug);
  return { title: org ? `Join ${org.name}` : "Join" };
}

export default async function JoinPage({ params }: Params) {
  const { slug } = await params;
  const org = await getPublicOrg(slug);
  if (!org) notFound();
  return (
    <main style={brandStyle(org.brand_color)} className="min-h-dvh bg-surface">
      <div className="brand-gradient on-dark px-4 pt-8 pb-28">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
          <OrgBrand name={org.name} logoUrl={org.logo_url} tagline={org.tagline} />
          <Link href={`/o/${org.slug}`} className="text-sm font-semibold text-white hover:underline">
            Sign in
          </Link>
        </div>
      </div>
      <div className="mx-auto -mt-20 flex max-w-xl flex-col gap-6 px-4 pb-10">
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>Request to join {org.name}</CardTitle>
            <CardDescription>
              For startups at {org.name}. Their team reviews your request; once approved you can book rooms and add your
              team.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <JoinForm slug={org.slug} />
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground">Room booking powered by MiyeeSpace</p>
        <SiteFooterLinks />
      </div>
    </main>
  );
}
