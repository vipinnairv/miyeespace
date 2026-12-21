import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { EnquiryForm } from "@/components/public/enquiry-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Request access" };

export default function RequestAccessPage() {
  return (
    <main className="min-h-dvh bg-surface px-4 py-10">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <Brand />
          <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Bring MiyeeSpace to your incubator or workspace</CardTitle>
            <CardDescription>
              Room and meeting-room booking for your startups and staff, with monthly free credits, approvals and
              statements. MiyeeSpace is invite-only: tell us about your organisation and we&apos;ll set up your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EnquiryForm />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
