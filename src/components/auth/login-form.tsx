"use client";

import { useState } from "react";
import { KeyRound, MailCheck } from "lucide-react";
import { useFormAction } from "@/hooks/use-form-action";
import { requestPasswordReset, sendMagicLink, signInWithPassword, type LoginState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

type Mode = "password" | "link" | "forgot";

/** Email + password by default; an emailed sign-in link and password reset as alternatives. */
export function LoginForm({ next, orgName }: { next: string; orgName?: string }) {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  return mode === "password" ? (
    <PasswordForm next={next} email={email} setEmail={setEmail} setMode={setMode} />
  ) : (
    <EmailForm key={mode} mode={mode} next={next} orgName={orgName} email={email} setEmail={setEmail} setMode={setMode} />
  );
}

type Shared = { next: string; email: string; setEmail: (v: string) => void; setMode: (m: Mode) => void };

function EmailField({ email, setEmail }: Pick<Shared, "email" | "setEmail">) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="email">Work email</Label>
      <Input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@startup.in"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
    </div>
  );
}

function ErrorLine({ state }: { state: LoginState }) {
  return state.status === "error" ? (
    <p className="text-sm text-danger" role="alert">
      {state.message}
    </p>
  ) : null;
}

function PasswordForm({ next, email, setEmail, setMode }: Shared) {
  const [state, onSubmit, pending] = useFormAction<LoginState>(signInWithPassword, { status: "idle" });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <EmailField email={email} setEmail={setEmail} />
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <button type="button" onClick={() => setMode("forgot")} className="text-xs font-semibold text-primary hover:underline">
            Forgot password?
          </button>
        </div>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <ErrorLine state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        <KeyRound /> {pending ? "Signing in…" : "Sign in"}
      </Button>
      <button type="button" onClick={() => setMode("link")} className="text-sm text-muted-foreground hover:text-primary hover:underline">
        No password yet? Email me a sign-in link
      </button>
    </form>
  );
}

function EmailForm({ mode, next, orgName, email, setEmail, setMode }: Shared & { mode: "link" | "forgot"; orgName?: string }) {
  const [state, onSubmit, pending] = useFormAction<LoginState>(mode === "link" ? sendMagicLink : requestPasswordReset, {
    status: "idle",
  });

  if (state.status === "sent") {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center" role="status">
        <div className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <MailCheck className="size-6" />
        </div>
        <p className="font-semibold">Check your inbox</p>
        <p className="text-sm text-muted-foreground">
          If <span className="font-semibold text-foreground">{state.email}</span> is registered with {orgName ?? "MiyeeSpace"},
          {mode === "link" ? " a sign-in link is on its way." : " a link to set a new password is on its way."} Open it in
          this browser.
        </p>
        <button type="button" onClick={() => setMode("password")} className="text-sm font-semibold text-primary hover:underline">
          Back to sign in
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <p className="text-sm text-muted-foreground">
        {mode === "link"
          ? "We'll email you a one-time sign-in link. Once in, you can set a password under My account."
          : "We'll email you a link. Open it to choose a new password."}
      </p>
      <EmailField email={email} setEmail={setEmail} />
      <ErrorLine state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : mode === "link" ? "Email me a sign-in link" : "Email me a reset link"}
      </Button>
      <button type="button" onClick={() => setMode("password")} className="text-sm text-muted-foreground hover:text-primary hover:underline">
        Back to sign in with password
      </button>
    </form>
  );
}
