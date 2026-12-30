import { requireOrgRole } from "@/lib/auth/session";
import { buildXlsx, xlsxResponse } from "@/lib/xlsx";

/** Blank import templates with one made-up example row each. Admins only. */
const TEMPLATES = {
  tenants: {
    header: ["Company Name", "Alias", "Collection POC", "Accounting POC", "CIN Number", "PAN Number", "TAN Number",
      "Contact No.", "System Generated ID", "Company Code", "Active"],
    rows: [["Example Robotics Private Limited", "Example Robotics", "A. Sharma", "B. Patel", "U72900GJ2025PTC000001",
      "AAAAA0000A", "AAAA00000A", "9800000000", "TEN-0001", "T-001", "Yes"]],
  },
  rooms: {
    header: ["Sub Unit Name", "Internal Visibility", "External Visibility", "Description", "Colour", "Internal Rate", "External Rate"],
    rows: [["Meeting Room 1", "Public", "Private", "6 SEATER MEETING ROOM", "0F766E", 500, 1000]],
  },
  consumption: {
    header: ["System ID", "Tenant SID", "Tenant Name", "Revenue Head", "Month", "Quantity", "Price", "Total Amount",
      "Invoice Number Generated", "Description"],
    rows: [["CON-0001", "T-001", "Example Robotics", "Meeting Room Bookings", "Nov 2026", 2, 500, 1000, "",
      "Booking: Meeting Room 1 02-Nov-2026 10:00 AM to 02-Nov-2026 12:00 PM"]],
  },
};

export async function GET(request: Request) {
  await requireOrgRole("ADMIN");
  const kind = new URL(request.url).searchParams.get("kind") as keyof typeof TEMPLATES;
  const t = TEMPLATES[kind];
  if (!t) return new Response("Unknown template", { status: 404 });
  return xlsxResponse(buildXlsx("Template", t.header, t.rows), `miyeespace-${kind}-template.xlsx`);
}
