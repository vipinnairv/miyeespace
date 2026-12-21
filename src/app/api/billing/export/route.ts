import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth/session";
import { getMonthBilling, statementNumber } from "@/lib/billing";

const csvCell = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  // Quote everything; neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

const istDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(iso))
    .replace(",", "");

export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (profile?.role !== "ADMIN" || !profile.is_active) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }
  const ym = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return NextResponse.json({ error: "month=YYYY-MM required" }, { status: 400 });

  const month = `${ym}-01`;
  const { rate, items } = await getMonthBilling(month);
  const header = [
    "Statement no", "Startup", "Space", "Start (IST)", "End (IST)", "Hours",
    "Credits used", "Overage credits", "Rate (INR/credit)", "Amount (INR)", "Booked by",
  ];
  const rows = items.map(({ row, line }) => [
    statementNumber(row.startup_id ?? "", month),
    row.startup_name,
    line.spaceName,
    istDateTime(line.startsAt),
    istDateTime(line.endsAt),
    line.hours,
    line.creditsUsed,
    line.overageCredits,
    rate,
    line.amount,
    row.booked_by,
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");

  return new NextResponse(`\uFEFF${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${profile.organization?.slug ?? "miyeespace"}-overage-${ym}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
