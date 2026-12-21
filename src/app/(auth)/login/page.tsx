import type { Metadata } from "next";
import { Brand } from "@/components/layout/brand";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  "link-expired": "That sign-in link has expired or was already used. Request a new one.",
  "no-profile": "Your account isn't linked to a startup yet. Contact the IIMA Ventures facility team.",
  inactive: "Your access has been turned off. Ask your founder or the IIMA Ventures team to restore it.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-4">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Brand className="justify-center" />
        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>For incubated startups and the IIMA Ventures team.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {error && ERRORS[error] && (
              <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-foreground" role="alert">
                {ERRORS[error]}
              </p>
            )}
            <LoginForm next={next ?? "/dashboard"} />
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground">
          IIMA Ventures · Centre for Innovation Incubation and Entrepreneurship, IIM Ahmedabad
        </p>
      </div>
    </main>
  );
}
