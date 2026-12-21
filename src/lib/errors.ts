import type { PostgrestError } from "@supabase/supabase-js";

/** Turn database errors into sentences a founder can act on. */
export function friendlyError(error: Pick<PostgrestError, "code" | "message"> | null | undefined): string {
  if (!error) return "Something went wrong. Please try again.";
  switch (error.code) {
    case "23P01":
      return "That slot was just taken. Pick another time.";
    case "42501":
      return error.message.includes("admin") ? "Only IIMA Ventures admins can do that." : error.message;
    case "23514":
    case "P0002":
      return error.message.charAt(0).toUpperCase() + error.message.slice(1);
    default:
      return "Something went wrong. Please try again.";
  }
}
