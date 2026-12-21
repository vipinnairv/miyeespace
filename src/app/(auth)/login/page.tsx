import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { LoginForm } from "@/components/auth/login-form";
import { LOGIN_ERRORS } from "@/components/auth/login-errors";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Brand className="justify-center" />
        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>Use the email your organisation registered for you.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {error && LOGIN_ERRORS[error] && (
              <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-foreground" role="alert">
                {LOGIN_ERRORS[error]}
              </p>
            )}
            <LoginForm next={next ?? "/dashboard"} />
          </CardContent>
        </Card>
        <p className="text-center text-sm text-muted-foreground">
          Run an incubator or co-working space?{" "}
          <Link href="/request-access" className="font-semibold text-primary hover:underline">
            Request access
          </Link>
        </p>
      </div>
    </main>
  );
}
