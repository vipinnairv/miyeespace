import { requireOrgRole } from "@/lib/auth/session";
import { listFloors, loadFloorMap } from "@/lib/floor-queries";
import { SEAT_KIND_SHORT, byName } from "@/lib/floors";
import { buildXlsx, xlsxResponse } from "@/lib/xlsx";
import { ddmmyyyy, isValidDate, todayIST } from "@/lib/utils";

/** Seat-by-seat occupancy of one floor on a date, as Excel. Admins only. */
export async function GET(request: Request) {
  await requireOrgRole("ADMIN");
  const url = new URL(request.url);
  const today = todayIST();
  const date = isValidDate(url.searchParams.get("date")) ? url.searchParams.get("date")! : today;
  const floor = (await listFloors()).find((f) => f.id === url.searchParams.get("floor"));
  if (!floor) return new Response("Floor not found", { status: 404 });
  const { units, seats } = await loadFloorMap(floor.id, date, false);
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  const rows = [...seats]
    .sort((a, b) => byName(unitName.get(a.unitId) ?? "", unitName.get(b.unitId) ?? "") || byName(a.name, b.name))
    .map((s) => [
      floor.buildingName,
      floor.name,
      unitName.get(s.unitId) ?? "",
      s.name,
      SEAT_KIND_SHORT[s.kind],
      s.planName ?? "",
      s.capacity,
      !s.isActive ? "Not in use" : s.kind === "ROOM" ? "Shared" : s.occupant ? "Occupied" : "Vacant",
      s.occupant?.name ?? "",
      s.occupant ? ddmmyyyy(s.occupant.from) : "",
      s.occupant?.to ? ddmmyyyy(s.occupant.to) : "",
    ]);
  const header = ["Building", "Floor", "Unit", "Seat", "Type", "Seat plan", "Capacity", "Status", "Startup", "From", "Until"];
  const safe = `${floor.buildingName}-${floor.name}`.replace(/[^A-Za-z0-9_-]+/g, "-");
  return xlsxResponse(buildXlsx(`Occupancy ${ddmmyyyy(date)}`, header, rows), `floor-${safe}-${date}.xlsx`);
}
