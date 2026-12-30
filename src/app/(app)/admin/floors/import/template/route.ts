import { requireOrgRole } from "@/lib/auth/session";
import { buildXlsx, xlsxResponse } from "@/lib/xlsx";

/** Excel template for importing seats. Same columns as a typical "Sub-Units" export. */
export async function GET() {
  await requireOrgRole("ADMIN");
  const header = ["Sub Unit Name", "Unit Name", "Floor Name", "Building Name", "Sub-Unit Type", "Sub-Unit Inventory Type", "Active", "Workstation", "Carpet Area", "Tag Tenants", "Description"];
  const rows = [
    ["WS_01", "Workstations", "GF", "Block A", "Dedicated Desk", "Workstation", "Yes", 1, "", "", ""],
    ["WS_02", "Workstations", "GF", "Block A", "Dedicated Desk", "Workstation", "Yes", 1, "", "", ""],
    ["CAB_01", "Cabins", "GF", "Block A", "Cabin", "4-seat cabin", "Yes", 4, 120, "", "Window side"],
    ["Board Room", "Meeting Rooms", "FF", "Block A", "Shared Resource", "", "Yes", 12, "", "", "12 seater board room"],
  ];
  return xlsxResponse(buildXlsx("Seats", header, rows), "miyeespace-seats-template.xlsx");
}
