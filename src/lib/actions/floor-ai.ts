"use server";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { createClient } from "@/lib/supabase/server";
import { detectedToFound, resizedSize } from "@/lib/vision";

const MODEL = "claude-opus-5-6";

const Detection = z.object({
  items: z.array(
    z.object({
      label: z.string().describe("Text written on the plan for this desk, cabin or room, exactly as shown; empty string if none"),
      kind: z.enum(["DESK", "CABIN", "ROOM", "OTHER"]),
      x1: z.number().describe("Left edge, pixels from the image's left"),
      y1: z.number().describe("Top edge, pixels from the image's top"),
      x2: z.number().describe("Right edge, pixels"),
      y2: z.number().describe("Bottom edge, pixels"),
    }),
  ),
});

export type AiFound = { text: string; kind: "DESK" | "CABIN" | "ROOM" | "OTHER"; box: { x: number; y: number; w: number; h: number } };
export type AiResult = { ok: true; message: string; found: AiFound[] } | { ok: false; message: string };

/**
 * Find desks, cabins and rooms on a floor's plan image with Claude vision.
 * Returns boxes in percent of the plan; nothing is saved until the admin confirms.
 */
export async function detectSeatsWithAI(floorId: string): Promise<AiResult> {
  const caller = await getProfile();
  if (!(caller?.role === "ADMIN" && caller.is_active && caller.org_id)) return { ok: false, message: "Admins only." };
  if (inDemo(caller)) return { ok: false, message: "The AI seat finder is turned off in the demo." };
  if (!z.uuid().safeParse(floorId).success) return { ok: false, message: "Unknown floor." };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, message: "The AI seat finder isn't set up on this site yet." };

  const supabase = await createClient();
  const [{ data: floor }, { data: seats }] = await Promise.all([
    supabase.from("floors").select("id, plan_url, plan_width, plan_height").eq("id", floorId).maybeSingle(),
    supabase.from("seats").select("name").eq("floor_id", floorId),
  ]);
  if (!floor?.plan_url) return { ok: false, message: "Upload a plan image first." };
  if (!floor.plan_width || !floor.plan_height) return { ok: false, message: "Upload the plan image again so its size is known." };

  const img = await fetch(floor.plan_url);
  const type = img.headers.get("content-type")?.split(";")[0] ?? "";
  if (!img.ok || !["image/png", "image/jpeg", "image/webp"].includes(type)) return { ok: false, message: "Couldn't open the plan image." };
  const data = Buffer.from(await img.arrayBuffer()).toString("base64");
  const size = resizedSize(floor.plan_width, floor.plan_height);

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "high", format: betaZodOutputFormat(Detection) },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: type as "image/png" | "image/jpeg" | "image/webp", data } },
            {
              type: "text",
              text:
                `This is an office floor plan, ${size.w}×${size.h} pixels. List every individual workstation desk (kind DESK), ` +
                `private cabin or office (CABIN), and meeting, board or conference room (ROOM) drawn on it. Use OTHER only for ` +
                `bookable spaces that fit none of these. Leave out corridors, toilets, pantries, lifts, stairs and other service areas.\n\n` +
                `For each one give its bounding box in absolute pixel coordinates of this image (x1, y1 top-left; x2, y2 bottom-right), ` +
                `tight around that one desk or room's outline. A row of desks is several items, one per desk. Put the text written ` +
                `on or inside it in label (for example WS_01, CAB-3, MR 1, Boardroom), exactly as written; use an empty string ` +
                `when nothing is written there. Don't invent labels.`,
            },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal") return { ok: false, message: "The AI couldn't read this plan. Place the seats by hand instead." };
    if (response.stop_reason !== "end_turn" || !response.parsed_output)
      return { ok: false, message: "The AI didn't finish reading the plan. Try again, or try a smaller, clearer image." };
    const found = detectedToFound(response.parsed_output.items, size, (seats ?? []).map((s) => s.name));
    return {
      ok: true,
      found,
      message: found.length ? `The AI found ${found.length} seat${found.length === 1 ? "" : "s"} and rooms. Check them before saving.` : "The AI found no desks or rooms on this plan.",
    };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, message: "The AI key on this site isn't valid. Ask the site owner to check it." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, message: "The AI is busy. Try again in a minute." };
    if (e instanceof Anthropic.APIError) return { ok: false, message: "The AI service had a problem. Try again in a minute." };
    return { ok: false, message: "The AI's answer couldn't be read. Try again." };
  }
}
