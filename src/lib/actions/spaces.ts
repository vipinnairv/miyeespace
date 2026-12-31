"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyError } from "@/lib/errors";
import { CAPACITY_RULE, CATEGORY_LABEL, LONG_TERM_CATEGORIES } from "@/lib/domain";
import type { SaveState } from "@/lib/actions/startups";

const categories = Object.keys(CATEGORY_LABEL) as [keyof typeof CATEGORY_LABEL, ...(keyof typeof CATEGORY_LABEL)[]];
const PHOTO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_PHOTOS = 6;

const optionalMoney = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v)))
  .pipe(z.number({ error: "Prices must be numbers." }).min(0, "Prices can't be negative.").max(10_000_000).nullable());

const spaceSchema = z
  .object({
    id: z.uuid().optional(),
    propertyId: z.uuid("Choose a property."),
    name: z.string().trim().min(2, "Enter a name.").max(120),
    category: z.enum(categories),
    capacity: z.coerce.number().int("Seats must be a whole number.").min(1, "At least one seat."),
    hourlyCreditCost: z.coerce.number().min(0, "Cost can't be negative.").max(1000),
    requiresApproval: z.boolean(),
    isActive: z.boolean(),
    location: z.string().trim().max(160).transform((v) => v || null),
    description: z.string().trim().max(300).transform((v) => v || null),
    externalHourlyRate: optionalMoney,
    externalMinHours: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : Number(v)))
      .pipe(z.number({ error: "Minimum hours must be a number." }).positive("Minimum hours must be above 0.").max(24).nullable()),
    fullDayPrice: optionalMoney,
    halfDayPrice: optionalMoney,
    startupsCanBook: z.boolean(),
    outsidersAllowed: z.boolean(),
    color: z
      .string()
      .trim()
      .transform((v) => (v ? v.toLowerCase() : null))
      .pipe(z.string().regex(/^#[0-9a-f]{6}$/, "Pick a colour.").nullable()),
  })
  .superRefine((v, ctx) => {
    const rule = CAPACITY_RULE[v.category];
    if (rule && (v.capacity < rule.min || v.capacity > rule.max)) {
      ctx.addIssue({
        code: "custom",
        path: ["capacity"],
        message: `${CATEGORY_LABEL[v.category]}s take ${rule.min}–${rule.max} seats.`,
      });
    }
  });

export async function saveSpace(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await getProfile();
  if (caller?.role !== "ADMIN" || !caller.is_active || !caller.org_id) return { ok: false, message: "Admins only." };
  if (inDemo(caller) && (formData.getAll("photos").some((f) => f instanceof File && f.size > 0) || formData.getAll("removePhoto").length)) {
    return { ok: false, message: "Adding or removing photos is turned off in the demo. Other changes to the room work." };
  }
  const s = (k: string) => String(formData.get(k) ?? "");

  const parsed = spaceSchema.safeParse({
    id: formData.get("id") || undefined,
    propertyId: formData.get("propertyId"),
    name: formData.get("name"),
    category: formData.get("category"),
    capacity: formData.get("capacity"),
    hourlyCreditCost: formData.get("hourlyCreditCost") || 0,
    requiresApproval: formData.get("requiresApproval") === "on",
    isActive: formData.get("isActive") === "on",
    location: s("location"),
    description: s("description"),
    externalHourlyRate: s("externalHourlyRate"),
    externalMinHours: s("externalMinHours"),
    fullDayPrice: s("fullDayPrice"),
    halfDayPrice: s("halfDayPrice"),
    startupsCanBook: formData.get("startupsCanBook") === "on",
    outsidersAllowed: formData.get("outsidersAllowed") === "on",
    color: s("color"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  const longTerm = LONG_TERM_CATEGORIES.includes(v.category);

  const supabase = await createClient();

  // Photos: keep the ones not ticked for removal, then add new uploads.
  let photos: string[] = [];
  if (v.id) {
    const { data: current } = await supabase.from("spaces").select("photo_urls").eq("id", v.id).maybeSingle();
    if (!current) return { ok: false, message: "Space not found." };
    const remove = new Set(formData.getAll("removePhoto").map(String));
    photos = current.photo_urls.filter((u) => !remove.has(u));
  }
  const uploads = formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (photos.length + uploads.length > MAX_PHOTOS) return { ok: false, message: `Up to ${MAX_PHOTOS} photos per space.` };
  for (const file of uploads) {
    const ext = PHOTO_TYPES[file.type];
    if (!ext) return { ok: false, message: "Photos must be PNG, JPG or WEBP." };
    if (file.size > 2 * 1024 * 1024) return { ok: false, message: `${file.name} is larger than 2 MB.` };
  }
  if (uploads.length) {
    const storage = createAdminClient().storage.from("space-photos");
    for (const file of uploads) {
      const path = `${caller.org_id}/${crypto.randomUUID()}.${PHOTO_TYPES[file.type]}`;
      const { error } = await storage.upload(path, file, { contentType: file.type, upsert: false });
      if (error) return { ok: false, message: `Couldn't upload ${file.name}. Try a smaller image.` };
      photos.push(storage.getPublicUrl(path).data.publicUrl);
    }
  }

  const row = {
    property_id: v.propertyId,
    name: v.name,
    capacity: v.capacity,
    // Long-term spaces are allocated, never booked by the hour.
    hourly_credit_cost: longTerm ? 0 : v.hourlyCreditCost,
    requires_approval: longTerm ? false : v.requiresApproval,
    is_active: v.isActive,
    location: v.location,
    description: v.description,
    photo_urls: photos,
    external_hourly_rate: longTerm ? null : v.externalHourlyRate,
    external_min_hours: longTerm ? null : v.externalMinHours,
    full_day_price: longTerm ? null : v.fullDayPrice,
    half_day_price: longTerm ? null : v.halfDayPrice,
    startups_can_book: longTerm ? true : v.startupsCanBook,
    outsiders_allowed: longTerm ? true : v.outsidersAllowed,
    color: longTerm ? null : v.color,
  };

  if (v.id) {
    // Category is fixed after creation so existing bookings and allocations stay valid.
    const { error } = await supabase.from("spaces").update(row).eq("id", v.id);
    if (error) return { ok: false, message: friendlyError(error) };
    revalidatePath("/", "layout");
    return { ok: true, message: "Space saved." };
  }

  const { error } = await supabase.from("spaces").insert({ ...row, category: v.category, org_id: caller.org_id });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  redirect("/admin/spaces");
}
