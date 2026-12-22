import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/domain";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordForm } from "@/components/account/password-form";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const [{ reset }, profile] = await Promise.all([searchParams, requireProfile()]);
  return (
    <>
      <PageHeader title="My account" />
      {reset && (
        <p className="rounded-md bg-primary-soft px-4 py-3 text-sm text-primary" role="status">
          You&apos;re signed in from the email link. Choose your new password below.
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>{profile.full_name}</CardTitle>
          <CardDescription>
            {profile.email} · {ROLE_LABEL[profile.role]}
            {profile.startup ? ` · ${profile.startup.name}` : profile.organization ? ` · ${profile.organization.name}` : ""}
          </CardDescription>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Sign in with your email and this password. You can still ask for an email link on the sign-in page.</CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>
    </>
  );
}
