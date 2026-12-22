"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { addPerson, type AddPersonState } from "@/lib/actions/team";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";

type Props =
  | { mode: "founder" }
  /** Org admin adding someone to a startup (founder or member). */
  | { mode: "admin"; startups: { id: string; name: string }[]; fixedStartupId?: string }
  /** Org admin adding their own admins and staff. */
  | { mode: "org" }
  /** Commander adding an admin to an organisation. */
  | { mode: "commander"; orgId: string };

export function AddPersonForm(props: Props) {
  const [state, onSubmit, pending] = useFormAction<AddPersonState>(addPerson, { ok: null });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok === true) {
      toast.success(state.message);
      formRef.current?.reset();
    } else if (state.ok === false) toast.error(state.message);
  }, [state]);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" name="fullName" required minLength={2} autoComplete="off" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="newEmail">Email</Label>
          <Input id="newEmail" name="email" type="email" required autoComplete="off" />
        </div>
        {props.mode === "admin" && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="role">Role</Label>
              <Select id="role" name="role" defaultValue={props.fixedStartupId ? "MEMBER" : "FOUNDER"}>
                <option value="FOUNDER">Founder</option>
                <option value="MEMBER">Member</option>

              </Select>
            </div>
            {props.fixedStartupId ? (
              <input type="hidden" name="startupId" value={props.fixedStartupId} />
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="startupId">Startup</Label>
                <Select id="startupId" name="startupId" defaultValue="" required>
                  <option value="" disabled>
                    Choose a startup
                  </option>
                  {props.startups.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </>
        )}
        {props.mode === "org" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role">Access</Label>
            <Select id="role" name="role" defaultValue="STAFF">
              <option value="STAFF">Staff: books rooms for the organisation</option>
              <option value="ADMIN">Admin: manages rooms, startups, people and billing</option>
            </Select>
          </div>
        )}
        {props.mode === "commander" && <input type="hidden" name="orgId" value={props.orgId} />}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="newPassword">First password (optional)</Label>
          <Input id="newPassword" name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" placeholder="Leave blank to use an email link" />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {props.mode === "founder" ? "Members can book within your credits. " : ""}
          {props.mode === "org" ? "Staff bookings don't use startup credits. " : ""}
          They sign in from the login page with this email and password, or ask for an email link and then set their own password.
        </p>
        <Button type="submit" disabled={pending}>
          <UserPlus /> {pending ? "Adding…" : "Add person"}
        </Button>
      </div>
    </form>
  );
}
