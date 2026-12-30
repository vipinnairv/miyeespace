import type { PostgrestError } from "@supabase/supabase-js";

/** Turn database errors into sentences a founder can act on. */
export function friendlyError(error: Pick<PostgrestError, "code" | "message"> | null | undefined): string {
  if (!error) return "Something went wrong. Please try again.";
  switch (error.code) {
    case "23P01":
      if (error.message.includes("allotment_seats")) return "One of those seats is already allotted to another startup for those dates.";
      return "That slot was just taken. Pick another time.";
    case "42501":
      return error.message.includes("admin") ? "Only admins can do that." : error.message;
    case "23505":
      if (error.message.includes("cabin_assigned")) return "That space is already allocated to another startup.";
      if (error.message.includes("organizations_slug")) return "That link name is already taken. Try another.";
      if (error.message.includes("_org_name")) return "That name is already used in your organisation.";
      if (error.message.includes("tenant_code")) return "Another startup already has that tenant code.";
      if (error.message.includes("seat_plans_property_name")) return "This property already has a plan with that name.";
      if (error.message.includes("buildings_name")) return "This property already has a building with that name.";
      if (error.message.includes("floors_name")) return "This building already has a floor with that name.";
      if (error.message.includes("units_name")) return "This floor already has a unit with that name.";
      if (error.message.includes("seats_name")) return "This floor already has a seat with that name.";
      if (error.message.includes("invoices_one_per_month")) return "That startup already has an invoice of this type for the month.";
      return "That name or email is already in use.";
    case "23514":
    case "P0002":
      return error.message.charAt(0).toUpperCase() + error.message.slice(1);
    default:
      return "Something went wrong. Please try again.";
  }
}
