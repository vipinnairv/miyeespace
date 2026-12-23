import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { EnquiryForm } from "@/components/public/enquiry-form";
import { SiteFooterLinks } from "@/components/public/legal-links";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Request access" };

export default function RequestAccessPage() {
  return (
    <main className="min-h-dvh bg-surface">
      <div className="brand-gradient on-dark px-4 pt-8 pb-28">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <Link href="/" aria-label="MiyeeSpace home"><Brand /></Link>
          <Link href="/login" className="text-sm font-semibold text-white hover:underline">
            Sign in
          </Link>
        </div>
      </div>
      <div className="mx-auto -mt-20 flex max-w-2xl flex-col gap-6 px-4 pb-10">
        <Card className="shadow-lg">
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
        <SiteFooterLinks />
      </div>
    </main>
  );
}
