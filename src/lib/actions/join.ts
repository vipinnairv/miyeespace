"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { grantAccess } from "@/lib/accounts";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { joinApprovedEmail, joinRequestEmail } from "@/lib/email-content";
import { notifyOrgAdmins, notifyPerson } from "@/lib/notify";
import { friendlyError } from "@/lib/errors";
import { getPublicOrg } from "@/lib/org";
import type { ActionResult } from "@/lib/actions/bookings";

export type JoinState = ActionResult | { ok: null };

const joinSchema = z.object({
  startupName: z.string().trim().min(2, "Enter your startup's name.").max(120),
  founderName: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.email("Enter a valid email.").transform((e) => e.trim().toLowerCase()),
  phone: z.string().trim().max(20).transform((v) => v || null),
  website: z.string().trim().max(200).transform((v) => v || null),
  teamSize: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int().min(0).max(10000).nullable()),
  message: z.string().trim().max(1000).transform((v) => v || null),
});

/** Public: a startup asks to join an organisation. The org admin approves it. */
export async function submitJoinRequest(_prev: JoinState, formData: FormData): Promise<JoinState> {
  if (String(formData.get("company_fax") ?? "") !== "") return { ok: true, message: "Request sent." }; // honeypot
  const org = await getPublicOrg(String(formData.get("slug") ?? ""));
  if (!org) return { ok: false, message: "This organisation isn't accepting requests." };

  const s = (k: string) => String(formData.get(k) ?? "");
  const parsed = joinSchema.safeParse({
    startupName: s("startupName"),
    founderName: s("founderName"),
    email: s("email"),
    phone: s("phone"),
    website: s("website"),
    teamSize: s("teamSize"),
    message: s("message"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;

  const admin = createAdminClient();
  const { data: dup } = await admin
    .from("join_requests")
    .select("id")
    .eq("org_id", org.id)
    .eq("email", v.email)
    .eq("status", "PENDING")
    .maybeSingle();
  if (dup) return { ok: true, message: `Your request is already with ${org.name}. They'll be in touch.` };
  // A flood from a script is turned away before it fills the admins' list (and inbox).
  const { count } = await admin
    .from("join_requests")
    .select("id", { count: "exact", head: true })
    .eq("org_id", org.id)
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if ((count ?? 0) >= 20) return { ok: false, message: "A lot of requests came in just now. Please try again in an hour." };

  const { error } = await admin.from("join_requests").insert({
    org_id: org.id,
    startup_name: v.startupName,
    founder_name: v.founderName,
    email: v.email,
    phone: v.phone,
    website: v.website,
    team_size: v.teamSize,
    message: v.message,
  });
  if (error) return { ok: false, message: "We couldn't send your request. Please try again." };
  notifyOrgAdmins(org.id, (o, site) => joinRequestEmail(v, o.name, site));
  return {
    ok: true,
    message: `Request sent to ${org.name}. Once approved, sign in at their MiyeeSpace page with ${v.email}.`,
  };
}

const approveSchema = z.object({
  id: z.uuid(),
  tier: z.enum(["DRAWING_BOARD", "LAUNCHPAD", "LIFTOFF"]),
  contractStart: z.iso.date("Pick a contract start date."),
  contractEnd: z.iso.date("Pick a contract end date."),
});

/** Org admin: approve (creates the startup and its founder) or decline a join request. */
export async function reviewJoinRequest(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id || !caller.organization) return { ok: false, message: "Admins only." };
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");

  if (formData.get("decision") === "decline") {
    const { data, error } = await supabase
      .from("join_requests")
      .update({ status: "DECLINED", reviewed_by: caller.id, reviewed_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "PENDING")
      .select("startup_name");
    if (error || !data?.length) return { ok: false, message: "Request not found." };
    revalidatePath("/", "layout");
    return { ok: true, message: `Declined ${data[0]!.startup_name}.` };
  }

  if (inDemo(caller)) return { ok: false, message: DEMO_BLOCKED };
  const parsed = approveSchema.safeParse({
    id,
    tier: formData.get("tier"),
    contractStart: formData.get("contractStart"),
    contractEnd: formData.get("contractEnd"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  if (v.contractEnd < v.contractStart) return { ok: false, message: "Contract end must be on or after the start." };

  const { data: req } = await supabase.from("join_requests").select("*").eq("id", v.id).eq("status", "PENDING").maybeSingle();
  if (!req) return { ok: false, message: "Request not found or already handled." };

  const { data: startup, error } = await supabase
    .from("startups")
    .insert({
      org_id: caller.org_id,
      name: req.startup_name,
      tier: v.tier,
      monthly_credits: null as unknown as number, // filled from the organisation's tier default
      contract_start: v.contractStart,
      contract_end: v.contractEnd,
    })
    .select("id")
    .single();
  if (error || !startup) return { ok: false, message: friendlyError(error) };

  const access = await grantAccess({
    fullName: req.founder_name,
    email: req.email,
    role: "FOUNDER",
    orgId: caller.org_id,
    startupId: startup.id,
  });
  if (!access.ok) {
    await supabase.from("startups").delete().eq("id", startup.id);
    return access;
  }
  await supabase
    .from("join_requests")
    .update({ status: "APPROVED", startup_id: startup.id, reviewed_by: caller.id, reviewed_at: new Date().toISOString() })
    .eq("id", req.id);
  const { name, slug } = caller.organization;
  notifyPerson(req.email, (site) => joinApprovedEmail({ startupName: req.startup_name, founderName: req.founder_name, email: req.email }, { name, slug }, site));
  revalidatePath("/", "layout");
  return { ok: true, message: `${req.startup_name} added. ${req.founder_name} can now sign in with ${req.email}.` };
}
