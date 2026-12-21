import type { PostgrestError } from "@supabase/supabase-js";

/** Turn database errors into sentences a founder can act on. */
export function friendlyError(error: Pick<PostgrestError, "code" | "message"> | null | undefined): string {
  if (!error) return "Something went wrong. Please try again.";
  switch (error.code) {
    case "23P01":
      return "That slot was just taken. Pick another time.";
    case "42501":
      return error.message.includes("admin") ? "Only admins can do that." : error.message;
    case "23505":
      if (error.message.includes("cabin_assigned")) return "That space is already allocated to another startup.";
      if (error.message.includes("billing_rates")) return "A rate already starts that month. Edit it instead.";
      if (error.message.includes("organizations_slug")) return "That link name is already taken. Try another.";
      if (error.message.includes("_org_name")) return "That name is already used in your organisation.";
      return "That name or email is already in use.";
    case "23514":
    case "P0002":
      return error.message.charAt(0).toUpperCase() + error.message.slice(1);
    default:
      return "Something went wrong. Please try again.";
  }
}
