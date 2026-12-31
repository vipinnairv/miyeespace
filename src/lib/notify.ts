import "server-only";
import { after } from "next/server";
import { COMPANY } from "@/lib/company";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEMO } from "@/lib/demo/config";
import { approvalNeededEmail, renderEmail, type BookingInfo, type EmailContent } from "@/lib/email-content";

/**
 * Notification emails, sent through Resend once RESEND_API_KEY and EMAIL_FROM are
 * set in Cloudflare. Until then nothing is sent and the app works as before.
 */
const emailOn = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

async function send(to: string[], content: EmailContent) {
  // Sample people have made-up addresses.
  const people = [...new Set(to.map((e) => e.trim().toLowerCase()))].filter((e) => e && !e.endsWith("example.com"));
  if (!people.length) return;
  const mail = renderEmail(content);
  const res = await fetch(`${process.env.RESEND_API_URL ?? "https://api.resend.com"}/emails/batch`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    // One message each, so nobody sees the others' addresses.
    body: JSON.stringify(people.slice(0, 20).map((p) => ({ from: process.env.EMAIL_FROM, to: [p], ...mail }))),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) console.error("Email not sent:", res.status, (await res.text()).slice(0, 200));
}

/** Runs after the reply has gone to the browser. A failed email never affects what the person did. */
function later(work: () => Promise<void>) {
  if (!emailOn()) return;
  after(async () => {
    try {
      await work();
    } catch (e) {
      console.error("Email not sent:", e);
    }
  });
}

/** To whoever runs MiyeeSpace. */
export const notifyOperator = (content: (site: string) => EmailContent) => later(() => send([COMPANY.email], content(COMPANY.website)));

async function sendToOrgAdmins(orgId: string, content: (org: { name: string; slug: string }, site: string) => EmailContent) {
  const admin = createAdminClient();
  const [{ data: org }, { data: admins }] = await Promise.all([
    admin.from("organizations").select("name, slug").eq("id", orgId).maybeSingle(),
    admin.from("users").select("email").eq("org_id", orgId).eq("role", "ADMIN").eq("is_active", true),
  ]);
  if (!org || org.slug === DEMO.slug) return;
  await send((admins ?? []).map((a) => a.email), content(org, COMPANY.website));
}

/** To every active admin of an organisation. The caller has already checked the request belongs there. */
export const notifyOrgAdmins = (orgId: string, content: (org: { name: string; slug: string }, site: string) => EmailContent) =>
  later(() => sendToOrgAdmins(orgId, content));

export const notifyPerson = (email: string, content: (site: string) => EmailContent) => later(() => send([email], content(COMPANY.website)));

async function loadBooking(id: string) {
  const { data: b } = await createAdminClient()
    .from("bookings")
    .select("org_id, starts_at, ends_at, purpose, space:spaces(name), startup:startups(name), user:users!bookings_user_id_fkey(full_name, email, is_active)")
    .eq("id", id)
    .maybeSingle();
  return b && { ...b, info: { room: b.space?.name ?? "Room", startsAt: b.starts_at ?? "", endsAt: b.ends_at ?? "", purpose: b.purpose } };
}

/** To the admins, when a booking waits for their approval. */
export function notifyApprovers(bookingId: string) {
  later(async () => {
    const b = await loadBooking(bookingId);
    if (!b?.org_id) return;
    const who = [b.user?.full_name, b.startup?.name].filter(Boolean).join(", ") || "Someone";
    await sendToOrgAdmins(b.org_id, (_org, site) => approvalNeededEmail(b.info, who, site));
  });
}

/** To the person who made a booking, once an admin has decided on it. */
export function notifyBooker(bookingId: string, content: (b: BookingInfo & { name: string }, site: string) => EmailContent) {
  later(async () => {
    const b = await loadBooking(bookingId);
    if (!b?.user?.is_active) return;
    await send([b.user.email], content({ ...b.info, name: b.user.full_name }, COMPANY.website));
  });
}
