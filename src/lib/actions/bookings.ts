"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { bookingReviewedEmail } from "@/lib/email-content";
import { notifyApprovers, notifyBooker } from "@/lib/notify";
import { friendlyError } from "@/lib/errors";
import { DAY_END_HOUR, DAY_START_HOUR, SLOT_MINUTES } from "@/lib/domain";
import { istToISO } from "@/lib/utils";

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };
export type BookingFormState = ActionResult | { ok: null };

const timeRe = /^([01]\d|2[0-3]):(00|30)$/;

const bookingSchema = z
  .object({
    spaceId: z.uuid(),
    date: z.iso.date("Pick a date."),
    start: z.string().regex(timeRe, "Pick a start time."),
    durationMinutes: z.coerce.number().int().min(SLOT_MINUTES).max(12 * 60),
    purpose: z.string().trim().min(3, "Tell us what the booking is for.").max(300),
    av: z.boolean(),
    mic: z.boolean(),
    projector: z.boolean(),
    // Admin/staff only: "org" (own team), a startup id, or "external" with a name
    bookFor: z.string().default("self"),
    externalName: z.string().trim().max(120).default(""),
  })
  .refine(
    (v) => {
      const [h = 0, m = 0] = v.start.split(":").map(Number);
      const endMinutes = h * 60 + m + v.durationMinutes;
      return h >= DAY_START_HOUR && endMinutes <= DAY_END_HOUR * 60;
    },
    { message: `Bookings must fall between ${DAY_START_HOUR}:00 and ${DAY_END_HOUR}:00.`, path: ["start"] },
  );

export async function createBooking(_prev: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const parsed = bookingSchema.safeParse({
    spaceId: formData.get("spaceId"),
    date: formData.get("date"),
    start: formData.get("start"),
    durationMinutes: formData.get("durationMinutes"),
    purpose: formData.get("purpose"),
    av: formData.get("av") === "on",
    mic: formData.get("mic") === "on",
    projector: formData.get("projector") === "on",
    bookFor: String(formData.get("bookFor") ?? "self"),
    externalName: String(formData.get("externalName") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };

  const v = parsed.data;
  if (v.bookFor === "external" && v.externalName.length < 2) {
    return { ok: false, message: "Enter who the outside booking is for." };
  }
  const forStartup = z.uuid().safeParse(v.bookFor).success ? v.bookFor : undefined;
  const startIso = istToISO(v.date, v.start);
  const endIso = new Date(new Date(startIso).getTime() + v.durationMinutes * 60_000).toISOString();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_booking", {
    p_space_id: v.spaceId,
    p_start: startIso,
    p_end: endIso,
    p_purpose: v.purpose,
    p_av_requirements: { av: v.av, mic: v.mic, projector: v.projector },
    p_startup_id: forStartup,
    p_external_name: v.bookFor === "external" ? v.externalName : undefined,
  });
  if (error || !data) return { ok: false, message: friendlyError(error) };

  revalidatePath("/", "layout"); // credit meter, bookings, availability
  if (data.status === "PENDING_APPROVAL") {
    notifyApprovers(data.id);
    return { ok: true, message: "Request sent. The facility team will review it and confirm." };
  }
  const rupees = (n: number) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  if (data.external_name) return { ok: true, message: `Booked for ${data.external_name}: ${rupees(data.amount)}.` };
  return {
    ok: true,
    message: data.is_overage
      ? `Booked. ${data.overage_credits} credits are beyond this month's free credits and will be billed (${rupees(
          data.overage_credits * data.rate_per_credit,
        )}).`
      : "Booked and confirmed.",
  };
}

export async function cancelBooking(bookingId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(bookingId).success) return { ok: false, message: "Unknown booking." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", { p_booking_id: bookingId });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Booking cancelled. Any credits used have been refunded." };
}

export async function reviewBooking(bookingId: string, approve: boolean, note?: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(bookingId).success) return { ok: false, message: "Unknown booking." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_booking", {
    p_booking_id: bookingId,
    p_approve: approve,
    p_note: note?.trim() || undefined,
  });
  if (error) return { ok: false, message: friendlyError(error) };
  notifyBooker(bookingId, (b, site) => bookingReviewedEmail({ ...b, approved: approve, note: note?.trim() || null }, site));
  revalidatePath("/", "layout");
  return { ok: true, message: approve ? "Booking approved." : "Booking rejected and credits refunded." };
}
