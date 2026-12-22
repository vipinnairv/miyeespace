"use client";

import { useRef } from "react";
import { useFormAction } from "@/hooks/use-form-action";
import { useToastResult } from "@/hooks/use-toast-result";
import { setPassword, type PasswordState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function PasswordForm() {
  const [state, onSubmit, pending] = useFormAction<PasswordState>(setPassword, { ok: null });
  const formRef = useRef<HTMLFormElement>(null);
  useToastResult(state, () => formRef.current?.reset());
  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex max-w-md flex-col gap-4">
      <Field id="password" label="New password" hint="At least 8 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
      </Field>
      <Field id="confirm" label="Type it again">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
      </Field>
      {state.ok === false && (
        <p className="text-sm text-danger" role="alert">
          {state.message}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
