import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth/session";
import { getMonthBilling, statementNumber } from "@/lib/billing";
import { buildXlsx, xlsxResponse } from "@/lib/xlsx";
import { istDate, istTime } from "@/lib/utils";

/** Use beyond free credits for a month, one row per booking, as Excel. */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (profile?.role !== "ADMIN" || !profile.is_active) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }
  const ym = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return NextResponse.json({ error: "month=YYYY-MM required" }, { status: 400 });

  const month = `${ym}-01`;
  const { items } = await getMonthBilling(month);
  const header = [
    "Statement no", "Startup", "Space", "Date", "Start", "End", "Hours",
    "Credits used", "Beyond free credits", "Rate (INR/credit)", "Amount (INR)", "Booked by",
  ];
  const rows = items.map(({ row, line }) => [
    statementNumber(row.startup_id ?? "", month),
    row.startup_name,
    line.spaceName,
    istDate(line.startsAt),
    istTime(line.startsAt),
    istTime(line.endsAt),
    line.hours,
    line.creditsUsed,
    line.overageCredits,
    line.rate,
    line.amount,
    row.booked_by,
  ]);
  return xlsxResponse(
    buildXlsx(`Usage ${ym}`, header, rows),
    `${profile.organization?.slug ?? "miyeespace"}-usage-${ym}.xlsx`,
  );
}
