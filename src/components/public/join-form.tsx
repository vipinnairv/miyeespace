"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { CheckCircle2 } from "lucide-react";
import { submitJoinRequest, type JoinState } from "@/lib/actions/join";
import { Button } from "@/components/ui/button";
import { PrivacyNotice } from "@/components/public/privacy-notice";
import { Input, Label, Textarea } from "@/components/ui/input";

export function JoinForm({ slug }: { slug: string }) {
  const [state, onSubmit, pending] = useFormAction<JoinState>(submitJoinRequest, { ok: null });
  if (state.ok === true) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center" role="status">
        <div className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="size-6" />
        </div>
        <p className="text-lg font-semibold">Request sent</p>
        <p className="max-w-md text-sm text-muted-foreground">{state.message}</p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="text" name="company_fax" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="startupName">Startup name *</Label>
          <Input id="startupName" name="startupName" required minLength={2} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="founderName">Your name (founder) *</Label>
          <Input id="founderName" name="founderName" required minLength={2} autoComplete="name" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Your email *</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="teamSize">Team size</Label>
          <Input id="teamSize" name="teamSize" type="number" min={0} inputMode="numeric" />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="message">Message</Label>
          <Textarea id="message" name="message" maxLength={1000} placeholder="Your programme or cohort, when you're starting…" />
        </div>
      </div>
      {state.ok === false && (
        <p className="text-sm text-danger" role="alert">
          {state.message}
        </p>
      )}
      <PrivacyNotice purpose="to review your request to join and set up your account" />
      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {pending ? "Sending…" : "Send request"}
      </Button>
    </form>
  );
}
