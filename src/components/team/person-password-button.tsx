"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setPersonPassword } from "@/lib/actions/team";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** "Set password" for someone else: a small inline box, so nobody needs a reset email. */
export function PersonPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Set password
      </Button>
    );
  }
  return (
    <form
      className="inline-flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await setPersonPassword(userId, password);
          if (res.ok) {
            toast.success(res.message);
            setPassword("");
            setOpen(false);
          } else toast.error(res.message);
        });
      }}
    >
      <Input
        type="text"
        aria-label={`New password for ${name}`}
        placeholder="New password (8+ characters)"
        autoComplete="off"
        minLength={8}
        maxLength={72}
        required
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="h-8 w-56"
      />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </form>
  );
}
