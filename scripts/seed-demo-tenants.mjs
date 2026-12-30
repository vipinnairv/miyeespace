// Optional, local only: demo company, lease, deposit, credit terms and KYC
// documents. Run after scripts/seed-demo.mjs (and, if you use them, the
// history and floor seeds):
//   node --env-file=.env.local scripts/seed-demo-tenants.mjs
// All names, numbers and IDs here are made up.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Refusing to seed demo data into a non-local project");
const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const ist = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const month = (offset) => {
  const d = new Date(`${ist.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 10);
};

const org = must(await db.from("organizations").select("id").eq("slug", "demo").single());
const startups = Object.fromEntries(
  must(await db.from("startups").select("id, name, contract_start").eq("org_id", org.id)).map((s) => [s.name, s]),
);
const admin = must(await db.from("users").select("id").eq("email", "facility@miyeespace.test").single());
const founder = must(await db.from("users").select("id").eq("email", "founder@vayu.test").single());
const vayu = startups["Vayu Mobility"];
const sutra = startups["Sutra Health Labs"];
const krishi = startups["Krishi Kosh Agritech"];

// Company & lease. Krishi Kosh is left waiting for lease approval.
const now = new Date().toISOString();
const company = {
  [vayu.id]: { alias: "Vayu", pan: "AAACV1234F", tan: "AHMV12345B", cin: "U34100GJ2024PTC000101", contact_phone: "079 4000 0101",
    accounting_poc: "Neha (accounts)", collection_poc: "Arjun Patel", city: "Ahmedabad", pincode: "380060",
    poc_name: "Arjun Patel", poc_email: "founder@vayu.test", poc_job_title: "Founder & CEO",
    lock_in_months: 12, notice_days: 90, payment_due_day: 7, security_deposit: 84000, deposit_months: 2,
    agreement_signed: true, agreement_registered: true, agreement_reg_no: "DEMO/REG/101", handover_date: vayu.contract_start,
    lease_approved_at: now },
  [sutra.id]: { alias: "Sutra Health", pan: "AABCS5678K", contact_phone: "079 4000 0202", accounting_poc: "Kavya Iyer",
    collection_poc: "Kavya Iyer", lock_in_months: 6, notice_days: 30, payment_due_day: 10, security_deposit: 12000,
    deposit_months: 2, agreement_signed: true, lease_approved_at: now },
  [krishi.id]: { alias: "Krishi Kosh", pan: "AADCK9012M", lock_in_months: 6, notice_days: 60, payment_due_day: 5,
    security_deposit: 24000, deposit_months: 2, agreement_signed: false },
};
for (const [id, fields] of Object.entries(company)) must(await db.from("startups").update(fields).eq("id", id));
// Everyone else (history seed startups, other organisation) counts as approved.
must(await db.from("startups").update({ lease_approved_at: now }).is("lease_approved_at", null).not("id", "eq", krishi.id));

// Escalation: Vayu's rent goes up 5% every 12 months.
must(await db.from("allotments").update({ escalation_pct: 5, escalation_start: month(-1), escalation_every_months: 12 }).eq("startup_id", vayu.id));

// Security deposit schedule: Vayu paid half, the rest is due next month.
await db.from("deposit_entries").delete().in("startup_id", [vayu.id, sutra.id]);
must(
  await db.from("deposit_entries").insert([
    { org_id: org.id, startup_id: vayu.id, due_date: vayu.contract_start, amount: 42000, received: true, received_date: vayu.contract_start, description: "First instalment" },
    { org_id: org.id, startup_id: vayu.id, due_date: month(1), amount: 42000, received: false, received_date: null, description: "Second instalment" },
    { org_id: org.id, startup_id: sutra.id, due_date: sutra.contract_start, amount: 12000, received: true, received_date: sutra.contract_start, description: null },
  ]),
);

// Credit terms: Sutra gets 60 extra credits over the next year and 10% off rent for six months.
await db.from("credit_terms").delete().in("startup_id", [sutra.id, krishi.id]);
must(
  await db.from("credit_terms").insert([
    { org_id: org.id, startup_id: sutra.id, kind: "CREDIT", applies_to: "USAGE", start_month: month(0), end_month: month(11), value: 60, remarks: "Programme cohort bonus" },
    { org_id: org.id, startup_id: sutra.id, kind: "DISCOUNT_PCT", applies_to: "RENT", start_month: month(0), end_month: month(5), value: 10, remarks: "Agritech fellowship" },
  ]),
);

// KYC documents for Vayu: two uploaded (one verified), one expected next week.
const types = Object.fromEntries(must(await db.from("document_types").select("id, name").eq("org_id", org.id)).map((t) => [t.name, t.id]));
const pdf = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 52>>stream\nBT /F1 14 Tf 20 60 Td (Demo document - not real) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);
const docs = [
  { type: "Company PAN Card", verified: true },
  { type: "Company Incorporation Certificate", verified: false },
];
for (const d of docs) {
  const sd = must(
    await db
      .from("startup_documents")
      .upsert(
        { org_id: org.id, startup_id: vayu.id, document_type_id: types[d.type], verified_at: d.verified ? now : null, verified_by: d.verified ? admin.id : null },
        { onConflict: "startup_id,document_type_id" },
      )
      .select("id")
      .single(),
  );
  const path = `${org.id}/${vayu.id}/${sd.id}/demo-${d.type.toLowerCase().replace(/[^a-z]+/g, "-")}.pdf`;
  await db.storage.from("tenant-documents").upload(path, pdf, { contentType: "application/pdf", upsert: true });
  await db.from("document_files").delete().eq("path", path);
  must(
    await db.from("document_files").insert({
      org_id: org.id, startup_id: vayu.id, startup_document_id: sd.id, path, file_name: `${d.type}.pdf`,
      mime_type: "application/pdf", size_bytes: pdf.length, uploaded_by: founder.id,
    }),
  );
}
must(
  await db.from("startup_documents").upsert(
    { org_id: org.id, startup_id: vayu.id, document_type_id: types["GST Certificate"], expected_date: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10) },
    { onConflict: "startup_id,document_type_id" },
  ),
);

// A one-off charge this month.
await db.from("consumptions").delete().eq("startup_id", sutra.id).eq("source", "MANUAL");
must(
  await db.from("consumptions").insert({
    org_id: org.id, startup_id: sutra.id, month: month(0), revenue_head: "Event Space",
    description: "Courtyard for product launch, half day", quantity: 1, unit_price: 8000, amount: 8000, source: "MANUAL", created_by: admin.id,
  }),
);
console.log("Demo tenant details seeded.");
