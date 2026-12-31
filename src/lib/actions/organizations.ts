"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getProfile } from "@/lib/auth/session";
import { DEMO_BLOCKED, inDemo } from "@/lib/demo/guard";
import { DEMO } from "@/lib/demo/config";
import { grantAccess } from "@/lib/accounts";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import { ORG_TYPES } from "@/lib/domain";
import type { SaveState } from "@/lib/actions/startups";
import type { TablesUpdate } from "@/types/database.types";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/, "Link name: 2–40 lowercase letters, numbers or dashes (e.g. sunrise-hub).")
  .refine((v) => v !== DEMO.slug, "That link name is reserved for the public demo.");

const createSchema = z.object({
  name: z.string().trim().min(2, "Enter the organisation's name.").max(160),
  slug: slugSchema,
  orgType: z.enum(ORG_TYPES),
  city: optionalText(80),
  website: optionalText(200),
  contactEmail: optionalText(160),
  contactPhone: optionalText(20),
  adminName: z.string().trim().min(2, "Enter the admin's full name.").max(120),
  adminEmail: z.email("Enter the admin's email.").transform((e) => e.trim().toLowerCase()),
  adminPassword: z
    .string()
    .transform((v) => v || null)
    .pipe(z.string().min(8, "The first password needs at least 8 characters.").max(72, "Use at most 72 characters.").nullable()),
  starterRooms: z.boolean(),
  enquiryId: z
    .string()
    .transform((v) => v || null)
    .pipe(z.uuid().nullable()),
});

async function requireCommander() {
  const caller = await getProfile();
  return caller?.role === "SUPER_ADMIN" && caller.is_active ? caller : null;
}

/** Commander: onboard an organisation and give its first admin access. */
export async function createOrganization(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await requireCommander())) return { ok: false, message: "Commander only." };
  const s = (k: string) => String(formData.get(k) ?? "");
  const parsed = createSchema.safeParse({
    name: s("name"),
    slug: s("slug"),
    orgType: s("orgType"),
    city: s("city"),
    website: s("website"),
    contactEmail: s("contactEmail"),
    contactPhone: s("contactPhone"),
    adminName: s("adminName"),
    adminEmail: s("adminEmail"),
    adminPassword: s("adminPassword"),
    starterRooms: formData.get("starterRooms") === "on",
    enquiryId: s("enquiryId"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;

  const admin = createAdminClient();
  const { data: org, error } = await admin
    .from("organizations")
    .insert({
      name: v.name,
      slug: v.slug,
      org_type: v.orgType,
      city: v.city,
      website: v.website,
      contact_email: v.contactEmail ?? v.adminEmail,
      contact_phone: v.contactPhone,
    })
    .select("id")
    .single();
  if (error || !org) return { ok: false, message: friendlyError(error) };

  const access = await grantAccess({
    fullName: v.adminName,
    email: v.adminEmail,
    role: "ADMIN",
    orgId: org.id,
    startupId: null,
    password: v.adminPassword,
  });
  if (!access.ok) {
    await admin.from("organizations").delete().eq("id", org.id); // all-or-nothing
    return access;
  }
  if (v.starterRooms) await admin.rpc("add_starter_spaces", { p_org: org.id });
  if (v.enquiryId) {
    await admin.from("enquiries").update({ status: "CONVERTED", organization_id: org.id }).eq("id", v.enquiryId);
  }
  revalidatePath("/commander", "layout");
  redirect(`/commander/organizations/${org.id}?created=1`);
}

const coreSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2, "Enter the organisation's name.").max(160),
  slug: slugSchema,
  orgType: z.enum(ORG_TYPES),
  isActive: z.boolean(),
});

/** Commander: rename, change the link name, or pause an organisation. */
export async function updateOrganizationCore(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await requireCommander())) return { ok: false, message: "Commander only." };
  const parsed = coreSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    slug: formData.get("slug"),
    orgType: formData.get("orgType"),
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  const { error } = await createAdminClient()
    .from("organizations")
    .update({ name: v.name, slug: v.slug, org_type: v.orgType, is_active: v.isActive })
    .eq("id", v.id);
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: v.isActive ? "Organisation saved." : "Organisation saved and paused: its people can't sign in." };
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

const settingsSchema = z.object({
  brandColor: z.string().regex(HEX, "Pick a brand colour."),
  tagline: optionalText(120),
  loginMessage: optionalText(600),
  address: optionalText(300),
  city: optionalText(80),
  website: optionalText(200),
  contactEmail: optionalText(160),
  contactPhone: optionalText(20),
  gstRate: z.coerce.number().min(0, "GST can't be negative.").max(28, "GST rate looks too high."),
  gstin: optionalText(15),
  creditsDrawingBoard: z.coerce.number().min(0).max(100000),
  creditsLaunchpad: z.coerce.number().min(0).max(100000),
  creditsLiftoff: z.coerce.number().min(0).max(100000),
  invoicePrefix: z.string().trim().regex(/^[A-Za-z0-9-]{1,12}$/, "Invoice prefix: up to 12 letters, digits or dashes."),
  creditNotePrefix: z.string().trim().regex(/^[A-Za-z0-9-]{1,12}$/, "Credit note prefix: up to 12 letters, digits or dashes."),
  debitNotePrefix: z.string().trim().regex(/^[A-Za-z0-9-]{1,12}$/, "Debit note prefix: up to 12 letters, digits or dashes."),
  sacCode: z.string().trim().regex(/^\d{4,8}$/, "SAC code: 4 to 8 digits."),
  paymentTermsDays: z.coerce.number().int().min(0, "Payment terms can't be negative.").max(90, "Payment terms: 90 days at most."),
  state: optionalText(60),
});

/**
 * Login-screen branding, contact details, GST and tier credits.
 * Org admins edit their own organisation; the Commander can edit any.
 */
export async function saveOrganizationSettings(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const caller = await getProfile();
  if (!caller?.is_active) return { ok: false, message: "Sign in again." };
  const isCommander = caller.role === "SUPER_ADMIN";
  if (!isCommander && caller.role !== "ADMIN") return { ok: false, message: "Admins only." };
  if (inDemo(caller)) return { ok: false, message: "Organisation settings are read-only in the demo, so every visitor sees the same incubator." };
  const orgId = isCommander ? String(formData.get("orgId") ?? "") : caller.org_id;
  if (!orgId || !z.uuid().safeParse(orgId).success) return { ok: false, message: "Unknown organisation." };

  const s = (k: string) => String(formData.get(k) ?? "");
  const parsed = settingsSchema.safeParse({
    brandColor: s("brandColor"),
    tagline: s("tagline"),
    loginMessage: s("loginMessage"),
    address: s("address"),
    city: s("city"),
    website: s("website"),
    contactEmail: s("contactEmail"),
    contactPhone: s("contactPhone"),
    gstRate: s("gstRate") || 0,
    gstin: s("gstin"),
    creditsDrawingBoard: s("creditsDrawingBoard"),
    creditsLaunchpad: s("creditsLaunchpad"),
    creditsLiftoff: s("creditsLiftoff"),
    invoicePrefix: s("invoicePrefix") || "INV",
    creditNotePrefix: s("creditNotePrefix") || "CN",
    debitNotePrefix: s("debitNotePrefix") || "DN",
    sacCode: s("sacCode") || "997212",
    paymentTermsDays: s("paymentTermsDays") || 4,
    state: s("state"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  if (v.website && !/^https?:\/\//.test(v.website)) v.website = `https://${v.website}`;

  const update: TablesUpdate<"organizations"> = {
    brand_color: v.brandColor,
    tagline: v.tagline,
    login_message: v.loginMessage,
    address: v.address,
    city: v.city,
    website: v.website,
    contact_email: v.contactEmail,
    contact_phone: v.contactPhone,
    gst_rate: v.gstRate,
    gstin: v.gstin?.toUpperCase() ?? null,
    credits_drawing_board: v.creditsDrawingBoard,
    credits_launchpad: v.creditsLaunchpad,
    credits_liftoff: v.creditsLiftoff,
    invoice_prefix: v.invoicePrefix,
    credit_note_prefix: v.creditNotePrefix,
    debit_note_prefix: v.debitNotePrefix,
    sac_code: v.sacCode,
    payment_terms_days: v.paymentTermsDays,
    state: v.state,
  };

  // Logo: uploaded with the service role after the permission check above.
  const logo = formData.get("logo");
  if (formData.get("removeLogo") === "on") update.logo_url = null;
  else if (logo instanceof File && logo.size > 0) {
    const ext = LOGO_TYPES[logo.type];
    if (!ext) return { ok: false, message: "Logo must be a PNG, JPG, WEBP or SVG image." };
    if (logo.size > 1024 * 1024) return { ok: false, message: "Logo must be 1 MB or smaller." };
    const path = `${orgId}/logo-${Date.now()}.${ext}`;
    const storage = createAdminClient().storage.from("org-logos");
    const { error: upErr } = await storage.upload(path, logo, { contentType: logo.type, upsert: false });
    if (upErr) return { ok: false, message: "Couldn't upload the logo. Try a smaller image." };
    update.logo_url = storage.getPublicUrl(path).data.publicUrl;
  }

  // Org admins go through RLS + column grants; the Commander uses the service role.
  const client = isCommander ? createAdminClient() : await createClient();
  const { data, error } = await client.from("organizations").update(update).eq("id", orgId).select("id");
  if (error) return { ok: false, message: friendlyError(error) };
  if (!data?.length) return { ok: false, message: "You can only edit your own organisation." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved. Your login page is updated." };
}
