import { requireOrgRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { buildXlsx, xlsxResponse } from "@/lib/xlsx";
import { addDays, addMonths } from "@/lib/utils";

const fmt = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${d}T00:00:00Z`))
    .replace(/ /g, "-");

/** The month's consumption, in the column layout accounting teams already use. Admins only. */
export async function GET(request: Request) {
  await requireOrgRole("ADMIN");
  const m = new URL(request.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return new Response("Pick a month", { status: 400 });
  const month = `${m}-01`;
  const supabase = await createClient();
  const { data } = await supabase
    .from("consumptions")
    .select("*, startup:startups(name, legal_name, tenant_code), invoice:invoices(invoice_no, status)")
    .eq("month", month)
    .order("created_at");
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}T00:00:00Z`));
  const end = addDays(addMonths(month, 1), -1);
  const rows = (data ?? []).map((r) => [
    r.external_ref ?? r.id.slice(0, 8).toUpperCase(),
    "One-Time",
    r.startup?.legal_name ?? r.startup?.name ?? "",
    r.startup?.tenant_code ?? "",
    r.startup?.name ?? "",
    r.revenue_head,
    monthLabel,
    fmt(month),
    fmt(end),
    Number(r.quantity),
    Number(r.unit_price),
    "Per Unit",
    Number(r.amount),
    r.chargeable ? "Yes" : "No",
    r.invoice?.status === "ISSUED" ? r.invoice.invoice_no : r.invoice?.status === "DRAFT" ? "Draft" : "",
    r.description,
    r.source === "BOOKING" ? "Booking" : r.source === "IMPORT" ? "Imported" : "Added",
  ]);
  const header = ["System ID", "Consumption Type", "Company Name", "Tenant SID", "Tenant Name", "Revenue Head", "Month",
    "Start Date", "End Date", "Quantity", "Price", "Billing Unit", "Total Amount", "Chargeable", "Invoice Number Generated",
    "Description", "Source"];
  return xlsxResponse(buildXlsx(`Consumption ${monthLabel}`, header, rows), `consumption-${m}.xlsx`);
}
