"use client";

import { useFormAction } from "@/hooks/use-form-action";

import { MailCheck } from "lucide-react";
import { sendMagicLink, type LoginState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function LoginForm({ next, orgName }: { next: string; orgName?: string }) {
  const [state, onSubmit, pending] = useFormAction<LoginState>(sendMagicLink, { status: "idle" });

  if (state.status === "sent") {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center" role="status">
        <div className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <MailCheck className="size-6" />
        </div>
        <p className="font-semibold">Check your inbox</p>
        <p className="text-sm text-muted-foreground">
          If <span className="font-semibold text-foreground">{state.email}</span> is registered with {orgName ?? "MiyeeSpace"},
          a sign-in link is on its way.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Work email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@startup.in" required />
      </div>
      {state.status === "error" && (
        <p className="text-sm text-danger" role="alert">
          {state.message}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending link…" : "Email me a sign-in link"}
      </Button>
    </form>
  );
}
