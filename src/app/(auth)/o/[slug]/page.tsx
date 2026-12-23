import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { brandStyle, getPublicOrg } from "@/lib/org";
import { OrgBrand } from "@/components/layout/org-brand";
import { SiteFooterLinks } from "@/components/public/legal-links";
import { LoginForm } from "@/components/auth/login-form";
import { LOGIN_ERRORS } from "@/components/auth/login-errors";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const org = await getPublicOrg((await params).slug);
  return { title: org ? `Sign in · ${org.name}` : "Sign in" };
}

/** An organisation's own, branded sign-in page: share this link with startups and staff. */
export default async function OrgLoginPage({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ next?: string; error?: string }> }) {
  const [{ slug }, { next, error }] = await Promise.all([params, searchParams]);
  const org = await getPublicOrg(slug);
  if (!org) notFound();

  const location = [org.address, org.city].filter(Boolean).join(", ");
  const website = org.website?.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <main style={brandStyle(org.brand_color)} className="grid min-h-dvh bg-surface lg:grid-cols-2">
      <section className="brand-gradient on-dark flex flex-col justify-between gap-10 px-6 py-10 sm:px-12 lg:py-16">
        <div className="flex flex-col gap-8">
          <OrgBrand name={org.name} logoUrl={org.logo_url} tagline={org.tagline} size="lg" className="items-start text-left lg:items-start" />
          {org.login_message && (
            <p className="max-w-md text-base leading-relaxed whitespace-pre-line text-white/90">{org.login_message}</p>
          )}
          <ul className="flex flex-col gap-2.5 text-sm text-muted-foreground">
            {location && (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-amber-300" /> {location}
              </li>
            )}
            {org.contact_email && (
              <li className="flex items-center gap-2">
                <Mail className="size-4 shrink-0 text-amber-300" />
                <a href={`mailto:${org.contact_email}`} className="hover:underline">{org.contact_email}</a>
              </li>
            )}
            {org.contact_phone && (
              <li className="flex items-center gap-2">
                <Phone className="size-4 shrink-0 text-amber-300" /> {org.contact_phone}
              </li>
            )}
            {website && org.website && (
              <li className="flex items-center gap-2">
                <Globe className="size-4 shrink-0 text-amber-300" />
                <a href={org.website} target="_blank" rel="noopener noreferrer" className="hover:underline">{website}</a>
              </li>
            )}
          </ul>
        </div>
        <p className="text-xs text-white/70">
          Room booking powered by <Link href="/" className="font-semibold hover:underline">MiyeeSpace</Link>
        </p>
      </section>

      <section className="flex flex-col items-center justify-center gap-8 px-4 py-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <Card className="border-t-4 border-t-primary shadow-lg">
            <CardHeader>
              <CardTitle className="text-xl">Sign in</CardTitle>
              <CardDescription>For {org.name} startups and team members.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {error && LOGIN_ERRORS[error] && (
                <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-foreground" role="alert">
                  {LOGIN_ERRORS[error]}
                </p>
              )}
              <LoginForm next={next ?? "/dashboard"} orgName={org.name} />
            </CardContent>
          </Card>
          <p className="text-center text-sm text-muted-foreground">
            New startup at {org.name}?{" "}
            <Link href={`/o/${org.slug}/join`} className="font-semibold text-primary hover:underline">
              Request to join
            </Link>
          </p>
        </div>
        <SiteFooterLinks />
      </section>
    </main>
  );
}
