import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABEL } from "@/lib/domain";
import { addMonths, hoursBetween, istDate, istTime, istToISO } from "@/lib/utils";
import { buildXlsx, xlsxResponse } from "@/lib/xlsx";

/** A month of bookings as Excel. RLS limits what each person can export. */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (!profile?.is_active || !profile.org_id) return NextResponse.json({ error: "Sign in" }, { status: 403 });
  const ym = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return NextResponse.json({ error: "month=YYYY-MM required" }, { status: 400 });
  const month = `${ym}-01`;
  const tenant = profile.role === "ADMIN" ? (request.nextUrl.searchParams.get("startup") ?? "") : "";

  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select(
      "starts_at, ends_at, purpose, status, credits_used, overage_credits, rate_per_credit, amount, external_name, user_id, space:spaces(name, property:properties(name)), startup:startups(name), user:users!bookings_user_id_fkey(full_name, email)",
    )
    .gte("starts_at", istToISO(month, "00:00"))
    .lt("starts_at", istToISO(addMonths(month, 1), "00:00"))
    .order("starts_at")
    .limit(5000);
  if (profile.role === "MEMBER" || profile.role === "STAFF") query = query.eq("user_id", profile.id);
  if (tenant === "org") query = query.is("startup_id", null).is("external_name", null);
  else if (tenant === "external") query = query.not("external_name", "is", null);
  else if (z.uuid().safeParse(tenant).success) query = query.eq("startup_id", tenant);
  const { data } = await query;

  const header = [
    "User Name", "User Email", "Booked For", "Resource", "Property", "Booking Status", "Date of Booking",
    "Start Time", "End Time", "Hours", "Credits", "Rate Per Hour (INR)", "Booking Amount (INR)",
    "Billed Beyond Free Credits (INR)", "Description",
  ];
  const rows = (data ?? []).map((b) => {
    const hours = hoursBetween(b.starts_at, b.ends_at);
    return [
      b.user?.full_name,
      b.user?.email,
      b.external_name ? `${b.external_name} (outside)` : (b.startup?.name ?? `${profile.organization?.name ?? "Organisation"} team`),
      b.space?.name,
      b.space?.property?.name,
      STATUS_LABEL[b.status],
      istDate(b.starts_at),
      istTime(b.starts_at),
      istTime(b.ends_at),
      hours,
      Number(b.credits_used),
      hours > 0 ? Math.round((Number(b.amount) / hours) * 100) / 100 : 0,
      Number(b.amount),
      Math.round(Number(b.overage_credits) * Number(b.rate_per_credit) * 100) / 100,
      b.purpose,
    ];
  });
  return xlsxResponse(buildXlsx(`Bookings ${ym}`, header, rows), `${profile.organization?.slug ?? "miyeespace"}-bookings-${ym}.xlsx`);
}
