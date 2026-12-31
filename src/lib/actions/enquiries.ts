"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { COMPANY } from "@/lib/company";
import { enquiryEmail } from "@/lib/email-content";
import { notifyOperator } from "@/lib/notify";
import { ORG_TYPES } from "@/lib/domain";
import type { ActionResult } from "@/lib/actions/bookings";

export type EnquiryState = ActionResult | { ok: null };

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);
const optionalCount = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v)))
  .pipe(z.number().int("Use a whole number.").min(0).max(100000).nullable());

const enquirySchema = z.object({
  orgName: z.string().trim().min(2, "Enter your organisation's name.").max(160),
  orgType: z.enum(ORG_TYPES),
  city: optionalText(80),
  website: optionalText(200),
  contactName: z.string().trim().min(2, "Enter your name.").max(120),
  designation: optionalText(120),
  email: z.email("Enter a valid work email.").transform((e) => e.trim().toLowerCase()),
  phone: z.string().trim().min(8, "Enter a phone number we can call.").max(20),
  startupsCount: optionalCount,
  staffCount: optionalCount,
  roomsCount: optionalCount,
  message: optionalText(2000),
});

/** Public "Request access" form. Saved for the Commander to review; nothing is created automatically. */
export async function submitEnquiry(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  // Honeypot: real people never see or fill this field.
  if (String(formData.get("company_fax") ?? "") !== "") return { ok: true, message: "Thanks! We'll be in touch." };

  const s = (k: string) => String(formData.get(k) ?? "");
  const parsed = enquirySchema.safeParse({
    orgName: s("orgName"),
    orgType: s("orgType"),
    city: s("city"),
    website: s("website"),
    contactName: s("contactName"),
    designation: s("designation"),
    email: s("email"),
    phone: s("phone"),
    startupsCount: s("startupsCount"),
    staffCount: s("staffCount"),
    roomsCount: s("roomsCount"),
    message: s("message"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;

  const admin = createAdminClient();
  const since = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
  const [mine, all] = await Promise.all([
    admin.from("enquiries").select("id", { count: "exact", head: true }).eq("email", v.email).eq("status", "NEW").gte("created_at", since(24)),
    admin.from("enquiries").select("id", { count: "exact", head: true }).gte("created_at", since(1)),
  ]);
  // A person may correct themselves a couple of times a day; a flood from a script is turned away.
  if ((mine.count ?? 0) >= 3) return { ok: true, message: "We already have your request. You'll get a reply by email, usually within a few days." };
  if ((all.count ?? 0) >= 30) return { ok: false, message: `We're getting a lot of requests right now. Please try again in an hour, or write to ${COMPANY.email}.` };

  const { error } = await admin.from("enquiries").insert({
    org_name: v.orgName,
    org_type: v.orgType,
    city: v.city,
    website: v.website,
    contact_name: v.contactName,
    designation: v.designation,
    email: v.email,
    phone: v.phone,
    startups_count: v.startupsCount,
    staff_count: v.staffCount,
    rooms_count: v.roomsCount,
    message: v.message,
  });
  if (error) return { ok: false, message: "We couldn't send your request. Please try again." };
  notifyOperator((site) => enquiryEmail(v, site));
  return { ok: true, message: "Thank you! Your request has been received. You'll get a reply by email, usually within a few days." };
}

const STATUSES = ["NEW", "CONTACTED", "CONVERTED", "DECLINED"] as const;

export async function setEnquiryStatus(id: string, status: (typeof STATUSES)[number]): Promise<ActionResult> {
  const caller = await getProfile();
  if (caller?.role !== "SUPER_ADMIN" || !caller.is_active) return { ok: false, message: "Commander only." };
  if (!z.uuid().safeParse(id).success || !STATUSES.includes(status)) return { ok: false, message: "Unknown enquiry." };
  const { error } = await createAdminClient().from("enquiries").update({ status }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't update the enquiry." };
  revalidatePath("/commander", "layout");
  return { ok: true, message: "Enquiry updated." };
}
