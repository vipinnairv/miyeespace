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
      if (error.message.includes("startups_org_external_ref")) return "Another startup already has that system ID.";
      if (error.message.includes("consumptions_org_external_ref")) return "A charge with that system ID is already imported.";
      if (error.message.includes("document_types_name")) return "There is already a document type with that name.";
      if (error.message.includes("startup_documents_unique")) return "That document is already on this startup's checklist.";
      if (error.message.includes("consumptions_booking_id")) return "That booking is already in consumption.";
      return "That name or email is already in use.";
    case "23514": {
      const known: [string, string][] = [
        ["credit_terms_pct", "A discount can be at most 100%."],
        ["credit_terms_range", "The term must end on or after the month it starts."],
        ["credit_terms_credit_usage", "Extra credits apply to meeting rooms only."],
        ["deposit_received_date", "Tick received before giving a received date."],
        ["payments_positive", "Enter the amount received or the TDS."],
        ["spaces_color_check", "Pick a colour."],
        ["startups_lease_numbers", "Check the lease numbers: lock-in, notice, payment day and deposit can't be negative."],
        ["allotments_escalation", "Escalation must be between 0 and 100%."],
        ["organizations_note_prefix", "Note prefixes: up to 12 letters, digits or dashes."],
      ];
      const hit = known.find(([k]) => error.message.includes(k));
      if (hit) return hit[1];
      if (error.message.includes("violates check constraint")) return "Some values are out of range. Check the form and try again.";
      return error.message.charAt(0).toUpperCase() + error.message.slice(1);
    }
    case "P0002":
      return error.message.charAt(0).toUpperCase() + error.message.slice(1);
    default:
      return "Something went wrong. Please try again.";
  }
}
