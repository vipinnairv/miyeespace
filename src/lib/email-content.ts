/** The wording and layout of notification emails. Pure functions, so they can be tested. */
import { formatRange } from "@/lib/utils";

export type EmailContent = { subject: string; lines: string[]; details?: [string, string | number | null | undefined][]; action?: { label: string; url: string } };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const shown = (d: EmailContent["details"]) => (d ?? []).filter(([, v]) => v !== null && v !== undefined && v !== "");

export function renderEmail(c: EmailContent) {
  const details = shown(c.details);
  const text = [
    ...c.lines,
    ...(details.length ? ["", ...details.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(c.action ? ["", `${c.action.label}: ${c.action.url}`] : []),
    "",
    "MiyeeSpace",
  ].join("\n");
  const html =
    `<div style="font-family:Verdana,Calibri,'Segoe UI',sans-serif;font-size:14px;line-height:1.6;color:#0f172a;max-width:560px">` +
    c.lines.map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join("") +
    (details.length
      ? `<table style="border-collapse:collapse;margin:4px 0 16px">${details
          .map(([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:#64748b;vertical-align:top">${esc(k)}</td><td style="padding:3px 0;white-space:pre-line">${esc(String(v))}</td></tr>`)
          .join("")}</table>`
      : "") +
    (c.action
      ? `<p style="margin:0 0 20px"><a href="${esc(c.action.url)}" style="background:#0057d9;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;display:inline-block">${esc(c.action.label)}</a></p>`
      : "") +
    `<p style="margin:0;color:#64748b;font-size:12px">MiyeeSpace</p></div>`;
  // One line only: a name typed into a form can't add email headers.
  return { subject: c.subject.replace(/\s+/g, " ").trim().slice(0, 150), text, html };
}

export const enquiryEmail = (
  v: { orgName: string; orgType: string; city: string | null; contactName: string; designation: string | null; email: string; phone: string; startupsCount: number | null; message: string | null },
  site: string,
): EmailContent => ({
  subject: `New access request: ${v.orgName}`,
  lines: [`${v.contactName} asked for access to MiyeeSpace.`],
  details: [["Organisation", v.orgName], ["Type", v.orgType.charAt(0) + v.orgType.slice(1).toLowerCase()], ["City", v.city], ["Contact", [v.contactName, v.designation].filter(Boolean).join(", ")],
    ["Email", v.email], ["Phone", v.phone], ["Startups", v.startupsCount], ["Message", v.message]],
  action: { label: "Open Enquiries", url: `${site}/commander/enquiries` },
});

export const joinRequestEmail = (v: { startupName: string; founderName: string; email: string; phone: string | null; message: string | null }, org: string, site: string): EmailContent => ({
  subject: `${v.startupName} asked to join ${org}`,
  lines: [`${v.founderName} sent a join request. Approve it to create the startup and its founder's sign-in.`],
  details: [["Startup", v.startupName], ["Founder", v.founderName], ["Email", v.email], ["Phone", v.phone], ["Message", v.message]],
  action: { label: "Review the request", url: `${site}/admin/join-requests` },
});

export const joinApprovedEmail = (v: { startupName: string; founderName: string; email: string }, org: { name: string; slug: string }, site: string): EmailContent => ({
  subject: `${v.startupName} is now on ${org.name}'s MiyeeSpace`,
  lines: [`Hello ${v.founderName},`, `${org.name} approved your request. Sign in with ${v.email}. The first time, choose \u201cEmail me a sign-in link\u201d, then set a password under My account.`],
  action: { label: "Sign in", url: `${site}/o/${org.slug}` },
});

export type BookingInfo = { room: string; startsAt: string; endsAt: string; purpose: string };
const bookingDetails = (b: BookingInfo): NonNullable<EmailContent["details"]> => [["Room", b.room], ["When", formatRange(b.startsAt, b.endsAt)], ["Purpose", b.purpose]];

export const approvalNeededEmail = (b: BookingInfo, who: string, site: string): EmailContent => ({
  subject: `Booking to approve: ${b.room}`,
  lines: [`${who} asked for a room that needs your approval.`],
  details: bookingDetails(b),
  action: { label: "Open Approvals", url: `${site}/admin/approvals` },
});

export const bookingReviewedEmail = (b: BookingInfo & { name: string; approved: boolean; note: string | null }, site: string): EmailContent => ({
  subject: `Booking ${b.approved ? "approved" : "not approved"}: ${b.room}`,
  lines: [`Hello ${b.name},`, b.approved ? "Your booking is confirmed." : "Your booking request was not approved. Any credits it used are back in your balance."],
  details: [...bookingDetails(b), ["Note", b.note]],
  action: { label: "My bookings", url: `${site}/bookings` },
});
