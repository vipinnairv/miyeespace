import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { INVOICE_STATUS_LABEL, INVOICE_TYPE_LABEL, readLines, serviceMonthLabel, type InvoiceType } from "@/lib/invoices";
import { ddmmyyyy } from "@/lib/utils";
import { buildXlsx, xlsxResponse } from "@/lib/xlsx";

/** A month's invoices in the column layout of a common workspace-software invoice export. */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (profile?.role !== "ADMIN" || !profile.is_active) {
    return NextResponse.json({ error: "Admins only" }, { status: 403 });
  }
  const ym = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return NextResponse.json({ error: "month=YYYY-MM required" }, { status: 400 });

  const supabase = await createClient();
  const { data } = await supabase
    .from("invoices")
    .select("*, startup:startups(name, billing_email)")
    .eq("service_month", `${ym}-01`)
    .order("invoice_type")
    .order("bill_to_name");

  const header = [
    "Sr. No.", "Invoice Number", "Tenant Code", "Brand Name", "Company Name", "Invoice Status", "Invoice Type",
    "Service Month", "Net Amount", "SGST", "CGST", "IGST", "Total", "Invoice Date (dd-mm-yyyy)",
    "Payment Due Date (dd-mm-yyyy)", "Holding Company Name", "Bill To Address", "Bill To GST No.", "Place of Supply",
    "Invoice Description", "Billing Email",
  ];
  const rows = (data ?? []).map((i, n) => [
    n + 1,
    i.invoice_no ?? "Draft",
    i.tenant_code,
    i.startup?.name,
    i.bill_to_name,
    INVOICE_STATUS_LABEL[i.status] ?? i.status,
    INVOICE_TYPE_LABEL[i.invoice_type as InvoiceType],
    serviceMonthLabel(i.service_month),
    Number(i.net_amount),
    Number(i.sgst),
    Number(i.cgst),
    Number(i.igst),
    Number(i.total),
    ddmmyyyy(i.invoice_date),
    ddmmyyyy(i.due_date),
    profile.organization?.name,
    i.bill_to_address,
    i.bill_to_gstin,
    i.place_of_supply,
    readLines(i.lines)
      .map((l) => l.description)
      .join("; "),
    i.startup?.billing_email,
  ]);
  return xlsxResponse(buildXlsx(`Invoices ${ym}`, header, rows), `${profile.organization?.slug ?? "miyeespace"}-invoices-${ym}.xlsx`);
}
