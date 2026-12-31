import "server-only";
import floorGeo from "./floors.json";
import { DEMO, DEMO_ACCOUNTS, demoUserId } from "./config";
import { discountLines, escalatedPrice, taxes, type InvoiceLine } from "@/lib/invoices";
import { round2 } from "@/lib/billing";
import { addDays, addMonths, istToISO, todayIST } from "@/lib/utils";
import type { Tables } from "@/types/database.types";

// Builds every row of the public demo: a made-up incubator with two
// buildings (three floors each), ten startups and six months of history.
// All names, numbers, addresses and tax IDs are invented sample data.

type Row = Record<string, unknown>;
type Geo = { width: number; height: number; seats: { name: string; x: number; y: number; w: number; h: number }[] }; // positions in % of the plan
const GEO = floorGeo as Record<string, Geo>;

/** Small seeded random generator, so the demo looks the same after every reset. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Ids: one random prefix per rebuild plus a counter (cheaper than thousands of randomUUID calls).
let idPrefix = "";
let idCount = 0;
const uuid = () => `${idPrefix}${(idCount++).toString(16).padStart(12, "0")}`;
/** "2026-10-01" + 630 minutes → "2026-10-01T10:30:00+05:30" (IST, no Date maths). */
const istAt = (day: string, minutes: number) =>
  `${day}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00+05:30`;
/** A fixed id from a text (FNV-1a, four rounds), so sample people keep their sign-in rows between rebuilds. */
function stableId(text: string) {
  let hex = "";
  for (let round = 0; round < 4; round++) {
    let h = 0x811c9dc5 ^ round;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    hex += (h >>> 0).toString(16).padStart(8, "0");
  }
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
const r3 = (v: number) => Math.round(v * 1000) / 1000;

const PROPERTIES = [
  { key: "it", name: "North Campus", building: "Innovation Tower", address: "Plot 14, Sample Tech Park, Outer Ring Road, Bengaluru 560103" },
  { key: "ss", name: "South Campus", building: "Startup Studio", address: "Plot 9, Sample Tech Park, Outer Ring Road, Bengaluru 560103" },
] as const;
type PropKey = (typeof PROPERTIES)[number]["key"];

const FLOORS: { key: string; prop: PropKey; name: string; level: number }[] = [
  { key: "a-gf", prop: "it", name: "Ground Floor", level: 0 },
  { key: "a-1f", prop: "it", name: "First Floor", level: 1 },
  { key: "a-2f", prop: "it", name: "Second Floor", level: 2 },
  { key: "b-gf", prop: "ss", name: "Ground Floor", level: 0 },
  { key: "b-1f", prop: "ss", name: "First Floor", level: 1 },
  { key: "b-2f", prop: "ss", name: "Second Floor", level: 2 },
];

// Seat plans per property. Cabins on ground floors seat 4, on first floors 6.
const PLANS = [
  { key: "ws", name: "Workstation", seats: 1, price: 7500 },
  { key: "cab4", name: "Private Cabin (4 seats)", seats: 4, price: 28000 },
  { key: "cab6", name: "Team Cabin (6 seats)", seats: 6, price: 40000 },
  { key: "suite", name: "Team Suite (10 seats)", seats: 10, price: 64000 },
] as const;
type PlanKey = (typeof PLANS)[number]["key"];

// Bookable rooms and the room drawn for each on the plans.
type RoomDef = {
  seat: string; floor: string; name: string; category: Tables<"spaces">["category"]; capacity: number; cost: number;
  approval?: boolean; outsiders?: number; minHours?: number; full?: number; half?: number; teamOnly?: boolean; color: string;
  description: string;
};
const ROOMS: RoomDef[] = [
  { seat: "BR_01", floor: "a-gf", name: "Boardroom", category: "BOARDROOM", capacity: 12, cost: 4, approval: true, outsiders: 2500, minHours: 2, full: 16000, half: 9000, color: "#7c3aed", description: "12-seat boardroom with a 75\" display and video-conferencing." },
  { seat: "MR_01", floor: "a-gf", name: "Meeting Room G1", category: "MEETING_ROOM", capacity: 6, cost: 2, color: "#0ea5e9", description: "Six seats, wall screen and whiteboard." },
  { seat: "PB_01", floor: "a-gf", name: "Phone Booth G1", category: "TELEPHONE_BOOTH", capacity: 1, cost: 0.5, color: "#14b8a6", description: "Quiet booth for calls." },
  { seat: "MR_101", floor: "a-1f", name: "Meeting Room 1A", category: "MEETING_ROOM", capacity: 6, cost: 2, color: "#0ea5e9", description: "Six seats with a wall screen." },
  { seat: "MR_102", floor: "a-1f", name: "Meeting Room 1B", category: "MEETING_ROOM", capacity: 6, cost: 2, color: "#0284c7", description: "Six seats with a wall screen." },
  { seat: "MR_103", floor: "a-1f", name: "Meeting Room 1C", category: "MEETING_ROOM", capacity: 8, cost: 2.5, color: "#2563eb", description: "Eight seats, good for interviews and reviews." },
  { seat: "PB_101", floor: "a-1f", name: "Phone Booth 1A", category: "TELEPHONE_BOOTH", capacity: 1, cost: 0.5, color: "#14b8a6", description: "Quiet booth for calls." },
  { seat: "PB_102", floor: "a-1f", name: "Phone Booth 1B", category: "TELEPHONE_BOOTH", capacity: 1, cost: 0.5, color: "#0d9488", description: "Quiet booth for calls." },
  { seat: "TR_201", floor: "a-2f", name: "Training Room", category: "CONFERENCE_HALL", capacity: 40, cost: 6, approval: true, outsiders: 4000, minHours: 2, full: 26000, half: 14000, color: "#f59e0b", description: "Classroom for 40 with projector and sound." },
  { seat: "TR_01", floor: "b-gf", name: "Event Hall", category: "CONFERENCE_HALL", capacity: 60, cost: 8, approval: true, outsiders: 6000, minHours: 3, full: 40000, half: 22000, teamOnly: true, color: "#ef4444", description: "Demo days, meetups and workshops for 60. Booked through the incubator team." },
  { seat: "BR_101", floor: "b-1f", name: "Studio Boardroom", category: "BOARDROOM", capacity: 10, cost: 3.5, approval: true, outsiders: 2200, minHours: 2, color: "#8b5cf6", description: "Ten-seat boardroom with video-conferencing." },
  { seat: "MR_101", floor: "b-1f", name: "Meeting Room S1", category: "MEETING_ROOM", capacity: 6, cost: 2, color: "#0ea5e9", description: "Six seats with a wall screen." },
  { seat: "PB_101", floor: "b-1f", name: "Phone Booth S1", category: "TELEPHONE_BOOTH", capacity: 1, cost: 0.5, color: "#14b8a6", description: "Quiet booth for calls." },
  { seat: "MR_201", floor: "b-2f", name: "Meeting Room S2A", category: "MEETING_ROOM", capacity: 6, cost: 2, color: "#0ea5e9", description: "Six seats with a wall screen." },
  { seat: "MR_202", floor: "b-2f", name: "Meeting Room S2B", category: "MEETING_ROOM", capacity: 6, cost: 2, color: "#0284c7", description: "Six seats with a wall screen." },
  { seat: "MR_203", floor: "b-2f", name: "Meeting Room S2C", category: "MEETING_ROOM", capacity: 8, cost: 2.5, color: "#2563eb", description: "Eight seats, good for interviews and reviews." },
  { seat: "PB_201", floor: "b-2f", name: "Phone Booth S2A", category: "TELEPHONE_BOOTH", capacity: 1, cost: 0.5, color: "#14b8a6", description: "Quiet booth for calls." },
  { seat: "PB_202", floor: "b-2f", name: "Phone Booth S2B", category: "TELEPHONE_BOOTH", capacity: 1, cost: 0.5, color: "#0d9488", description: "Quiet booth for calls." },
];

// The ten startups. Months = how long ago they joined.
type Seats = { prop: PropKey; floor: string; plan: PlanKey; seats: string[]; price?: number; endedMonthsAgo?: number; startedMonthsAgo?: number };
type StartupDef = {
  key: string; name: string; legal: string; domain: string; tier: Tables<"startups">["tier"]; months: number; sector: string;
  state: string; stateCode: string; city: string; founder: [string, string]; members: [string, string][];
  allot: Seats[]; status?: "ON_NOTICE"; pendingLease?: boolean;
};
const desks = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `WS_${prefix}${String(from + i).padStart(prefix ? 2 : 2, "0")}`);
const STARTUPS: StartupDef[] = [
  { key: "nimbus", name: "Nimbusgrid Energy", legal: "Nimbusgrid Energy Private Limited", domain: "nimbusgrid", tier: "LIFTOFF", months: 16, sector: "Clean energy",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Ananya Rao", "Founder & CEO"],
    members: [["Kiran Shetty", "CTO"], ["Farah Siddiqui", "Operations lead"], ["Dev Malhotra", "Hardware engineer"]],
    allot: [{ prop: "it", floor: "a-1f", plan: "cab6", seats: ["CAB_101"] }, { prop: "it", floor: "a-1f", plan: "ws", seats: desks("1", 1, 10) }] },
  { key: "krishi", name: "Krishiyantra Agritech", legal: "Krishiyantra Agritech Private Limited", domain: "krishiyantra", tier: "LAUNCHPAD", months: 14, sector: "Agritech",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Rohan Gowda", "Co-founder"],
    members: [["Lakshmi Narayan", "Agronomist"], ["Imran Khan", "Field operations"]],
    allot: [
      { prop: "ss", floor: "b-2f", plan: "ws", seats: desks("2", 1, 4), endedMonthsAgo: 3 },
      { prop: "ss", floor: "b-1f", plan: "cab6", seats: ["CAB_101"], startedMonthsAgo: 3 },
      { prop: "ss", floor: "b-1f", plan: "ws", seats: desks("1", 1, 8), startedMonthsAgo: 3 },
    ] },
  { key: "pulse", name: "Pulsewise Health Labs", legal: "Pulsewise Health Labs Private Limited", domain: "pulsewise", tier: "LAUNCHPAD", months: 11, sector: "Health tech",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Dr. Sneha Pillai", "Founder"],
    members: [["Arvind Menon", "Product manager"], ["Pooja Desai", "Clinical lead"]],
    allot: [{ prop: "it", floor: "a-gf", plan: "cab4", seats: ["CAB_01"] }, { prop: "it", floor: "a-gf", plan: "ws", seats: desks("", 1, 8) }] },
  { key: "ledger", name: "Ledgerly Fintech", legal: "Ledgerly Technologies Private Limited", domain: "ledgerly", tier: "LIFTOFF", months: 18, sector: "Fintech",
    state: "Maharashtra", stateCode: "27", city: "Pune", founder: ["Vikram Joshi", "Founder & CEO"],
    members: [["Neha Kulkarni", "Head of engineering"], ["Sameer Patil", "Compliance"], ["Riya Thomas", "Designer"]],
    allot: [{ prop: "it", floor: "a-2f", plan: "suite", seats: ["SU_201"] }, { prop: "it", floor: "a-2f", plan: "ws", seats: desks("2", 1, 12) }] },
  { key: "vidya", name: "Vidyaloop EdTech", legal: "Vidyaloop Learning Private Limited", domain: "vidyaloop", tier: "LAUNCHPAD", months: 15, sector: "Education",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Priya Venkatesh", "Co-founder"],
    members: [["Aditya Bhat", "Content lead"], ["Meghna Roy", "Growth"]],
    allot: [{ prop: "it", floor: "a-1f", plan: "ws", seats: desks("1", 11, 24), price: 7000 }] },
  { key: "route", name: "Routewala Logistics", legal: "Routewala Logistics Private Limited", domain: "routewala", tier: "LIFTOFF", months: 12, sector: "Logistics",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Harish Reddy", "Founder & CEO"],
    members: [["Swati Mishra", "Operations"], ["Naveen Kumar", "Engineering"], ["Tanya Sen", "Sales"]],
    allot: [{ prop: "ss", floor: "b-2f", plan: "suite", seats: ["SU_201"] }, { prop: "ss", floor: "b-1f", plan: "ws", seats: desks("1", 9, 24) }] },
  { key: "kala", name: "Kalakari Crafts", legal: "Kalakari Crafts Private Limited", domain: "kalakari", tier: "DRAWING_BOARD", months: 8, sector: "D2C commerce",
    state: "Karnataka", stateCode: "29", city: "Mysuru", founder: ["Divya Hegde", "Founder"],
    members: [["Sanjay Rao", "Supply chain"]],
    allot: [{ prop: "ss", floor: "b-gf", plan: "cab4", seats: ["CAB_01", "CAB_02"] }, { prop: "ss", floor: "b-gf", plan: "ws", seats: desks("", 1, 4) }] },
  { key: "orbit", name: "Orbitronix Robotics", legal: "Orbitronix Robotics Private Limited", domain: "orbitronix", tier: "LIFTOFF", months: 10, sector: "Robotics",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Arjun Nair", "Founder & CTO"],
    members: [["Kavya Iyer", "Mechanical lead"], ["Zubin Mehta", "Embedded engineer"]],
    allot: [{ prop: "it", floor: "a-1f", plan: "cab6", seats: ["CAB_102", "CAB_103"] }, { prop: "it", floor: "a-1f", plan: "ws", seats: desks("1", 25, 32) }] },
  { key: "anna", name: "Annapurna Bites", legal: "Annapurna Bites Foods Private Limited", domain: "annapurnabites", tier: "DRAWING_BOARD", months: 9, sector: "Food tech",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Shalini Prasad", "Founder"],
    members: [["Gautam Rao", "Kitchen operations"]], status: "ON_NOTICE",
    allot: [{ prop: "ss", floor: "b-1f", plan: "cab6", seats: ["CAB_102"] }, { prop: "ss", floor: "b-2f", plan: "ws", seats: desks("2", 5, 10) }] },
  { key: "prompt", name: "Promptforge AI", legal: "Promptforge AI Private Limited", domain: "promptforge", tier: "DRAWING_BOARD", months: 0, sector: "AI tools",
    state: "Karnataka", stateCode: "29", city: "Bengaluru", founder: ["Ishaan Kapoor", "Founder"],
    members: [["Aisha Qureshi", "ML engineer"]], pendingLease: true,
    allot: [{ prop: "it", floor: "a-gf", plan: "ws", seats: desks("", 9, 12) }] },
];

const UNIT_COLOR: Record<string, string> = {
  "Open Workstations": "#6AABF1", Cabins: "#A78BFA", "Team Cabins": "#C084FC", Suites: "#F59E0B", "Meeting Rooms": "#38BDF8",
};
const unitFor = (seat: string, floor: string) =>
  seat.startsWith("WS_") ? "Open Workstations"
  : seat.startsWith("CAB_") ? (floor.endsWith("gf") ? "Cabins" : "Team Cabins")
  : seat.startsWith("SU_") ? "Suites" : "Meeting Rooms";
const planFor = (seat: string, floor: string): PlanKey | null =>
  seat.startsWith("WS_") ? "ws" : seat.startsWith("CAB_") ? (floor.endsWith("gf") ? "cab4" : "cab6") : seat.startsWith("SU_") ? "suite" : null;

const fakeGstin = (code: string, i: number) => `${code}AAB${"CDEFGHJKLM"[i % 10]}D${String(4100 + i * 37).padStart(4, "0")}${"ABCDEFGHJK"[i % 10]}1Z${(i + 3) % 10}`;
const fakePan = (i: number) => `AAB${"CDEFGHJKLM"[i % 10]}D${String(4100 + i * 37).padStart(4, "0")}${"ABCDEFGHJK"[i % 10]}`;
const email = (name: string, domain: string) =>
  `${name.replace(/^Dr\. /, "").toLowerCase().split(" ")[0]}@${domain}.example.com`;
const fy = (date: string) => {
  const y = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0);
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
};

export function buildDemoPayload(origin: string) {
  idPrefix = crypto.randomUUID().slice(0, 24);
  idCount = 0;
  const rand = rng(20261229);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;
  const today = todayIST();
  const month0 = `${today.slice(0, 7)}-01`;
  const monthAgo = (n: number) => addMonths(month0, -n);
  const now = new Date().toISOString();

  const orgId = uuid();
  const org = {
    id: orgId, name: DEMO.name, slug: DEMO.slug, org_type: "INCUBATOR", brand_color: "#4f46e5",
    tagline: "Where ideas become companies", login_message: "This is a sample incubator with made-up data. It resets every day.",
    address: "Sample Tech Park, Outer Ring Road", city: "Bengaluru", state: "Karnataka", website: null,
    contact_email: "hello@demo-incubator.example.com", contact_phone: null, gst_rate: 18, gstin: "29AAACD0000D1Z5",
    credits_drawing_board: 10, credits_launchpad: 20, credits_liftoff: 40, invoice_prefix: "DI", credit_note_prefix: "DI-CN",
    debit_note_prefix: "DI-DN", payment_terms_days: 15, sac_code: "997212", is_active: true,
    created_at: now, updated_at: now,
  };
  const orgRow = org as unknown as Tables<"organizations">;

  // ---- People
  const authUsers: Row[] = [];
  const users: Row[] = [];
  const person = (id: string, full_name: string, mail: string, role: string, startup_id: string | null) => {
    authUsers.push({ id, email: mail, full_name });
    users.push({ id, full_name, email: mail, role, org_id: orgId, startup_id, is_active: true });
    return id;
  };
  const adminId = person(demoUserId("admin"), DEMO_ACCOUNTS.admin.name, DEMO_ACCOUNTS.admin.email, "ADMIN", null);
  const staffId = person(demoUserId("staff"), DEMO_ACCOUNTS.staff.name, DEMO_ACCOUNTS.staff.email, "STAFF", null);
  person(demoUserId("finance"), "Rahul Bansal", "finance@demo-incubator.example.com", "ADMIN", null);

  // ---- Properties, rooms, seat plans
  const propId: Record<PropKey, string> = { it: uuid(), ss: uuid() };
  const properties = PROPERTIES.map((p) => ({
    id: propId[p.key], org_id: orgId, name: p.name, address: p.address, credit_value: 250, credit_rule: "PER_SEAT", credits_per_seat: 3,
  }));
  const planId: Record<string, string> = {};
  const deskCount = (prop: PropKey, kind: PlanKey) =>
    FLOORS.filter((f) => f.prop === prop).reduce((n, f) => n + GEO[f.key]!.seats.filter((s) => planFor(s.name, f.key) === kind).length, 0);
  const seatPlans = PROPERTIES.flatMap((p) =>
    PLANS.map((pl) => {
      const id = uuid();
      planId[`${p.key}:${pl.key}`] = id;
      return { id, property_id: propId[p.key], name: pl.name, seats: pl.seats, monthly_price: pl.price, units_total: deskCount(p.key, pl.key) };
    }),
  );
  const floorLabel = Object.fromEntries(FLOORS.map((f) => [f.key, `${PROPERTIES.find((p) => p.key === f.prop)!.building} · ${f.name}`]));
  const spaceId: Record<string, string> = {};
  const spaces: Row[] = ROOMS.map((r) => {
    const id = uuid();
    spaceId[`${r.floor}:${r.seat}`] = id;
    spaceId[r.name] = id;
    return {
      id, org_id: orgId, property_id: propId[FLOORS.find((f) => f.key === r.floor)!.prop], name: r.name, category: r.category,
      capacity: r.capacity, hourly_credit_cost: r.cost, requires_approval: Boolean(r.approval), is_active: true,
      location: floorLabel[r.floor], description: r.description, color: r.color,
      external_hourly_rate: r.outsiders ?? null, external_min_hours: r.minHours ?? null, full_day_price: r.full ?? null,
      half_day_price: r.half ?? null, startups_can_book: !r.teamOnly, outsiders_allowed: Boolean(r.outsiders),
      updated_at: new Date(Date.now() + 60_000).toISOString(), // counts as set up on the Setup guide
    };
  });
  spaces.push({
    id: (spaceId.Courtyard = uuid()), org_id: orgId, property_id: propId.ss, name: "Courtyard", category: "COURTYARD", capacity: 80,
    hourly_credit_cost: 5, requires_approval: true, is_active: true, location: "Startup Studio · Open-air courtyard",
    description: "Open-air courtyard for evening events and community meetups.", color: "#22c55e", external_hourly_rate: 3500,
    external_min_hours: 3, full_day_price: 30000, half_day_price: 16000, startups_can_book: false, outsiders_allowed: true,
    updated_at: new Date(Date.now() + 60_000).toISOString(),
  });

  // ---- Buildings, floors, units, seats
  const buildings: Row[] = [];
  const floors: Row[] = [];
  const units: Row[] = [];
  const seats: Row[] = [];
  const seatId: Record<string, string> = {};
  for (const p of PROPERTIES) {
    const bId = uuid();
    buildings.push({ id: bId, org_id: orgId, property_id: propId[p.key], name: p.building, sort_order: p.key === "it" ? 1 : 2 });
    for (const f of FLOORS.filter((x) => x.prop === p.key)) {
      const geo = GEO[f.key]!;
      const fId = uuid();
      floors.push({ id: fId, org_id: orgId, building_id: bId, name: f.name, level: f.level, plan_url: `${origin}/demo/plans/${f.key}.png`, plan_width: geo.width, plan_height: geo.height });
      const unitId: Record<string, string> = {};
      for (const s of geo.seats) {
        const uName = unitFor(s.name, f.key);
        if (!unitId[uName]) {
          unitId[uName] = uuid();
          units.push({ id: unitId[uName], org_id: orgId, floor_id: fId, name: uName, color: UNIT_COLOR[uName] });
        }
        const plan = planFor(s.name, f.key);
        const room = ROOMS.find((r) => r.floor === f.key && r.seat === s.name);
        const id = uuid();
        seatId[`${f.key}:${s.name}`] = id;
        seats.push({
          id, org_id: orgId, floor_id: fId, unit_id: unitId[uName], name: s.name,
          kind: plan === "ws" ? "DESK" : plan ? "CABIN" : "ROOM",
          seat_plan_id: plan ? planId[`${p.key}:${plan}`] : null,
          space_id: room ? spaceId[`${f.key}:${s.name}`] : null,
          capacity: plan ? PLANS.find((x) => x.key === plan)!.seats : room?.capacity ?? 1,
          is_active: true, pos_x: r3(s.x), pos_y: r3(s.y), pos_w: r3(s.w), pos_h: r3(s.h),
        });
      }
    }
  }

  // ---- Startups, people, allotments, lease, deposits, terms
  const startups: Row[] = [];
  const allotments: Row[] = [];
  const allotmentSeats: Row[] = [];
  const deposits: Row[] = [];
  const terms: Row[] = [];
  const team: Record<string, string[]> = {};
  const sById: Record<string, Row> = {};
  type Allot = { startup: string; plan: string; planName: string; prop: string; quantity: number; price: number; start: string; end: string | null; escPct: number; escStart: string | null; escEvery: number };
  const allotList: Allot[] = [];
  STARTUPS.forEach((d, i) => {
    const id = uuid();
    const start = d.months === 0 ? month0 : addDays(monthAgo(d.months), Math.floor(rand() * 10));
    const end = d.status === "ON_NOTICE" ? addDays(addMonths(month0, 2), -1) : addDays(addMonths(start.slice(0, 8) + "01", 24), -1);
    const founderMail = d.key === "nimbus" ? DEMO_ACCOUNTS.founder.email : email(d.founder[0], d.domain);
    const rent = d.allot.filter((a) => a.endedMonthsAgo === undefined)
      .reduce((s, a) => s + (a.price ?? PLANS.find((p) => p.key === a.plan)!.price) * a.seats.length, 0);
    const row: Row = {
      id, org_id: orgId, name: d.name, tier: d.tier, monthly_credits: { DRAWING_BOARD: 10, LAUNCHPAD: 20, LIFTOFF: 40 }[d.tier],
      contract_start: start, contract_end: end, tenant_code: `DI-${String(101 + i)}`, legal_name: d.legal,
      billing_address: `Sample address ${i + 1}, ${d.city}`, gstin: d.months === 0 ? null : fakeGstin(d.stateCode, i), state: d.state,
      billing_email: `accounts@${d.domain}.example.com`, credits_auto: true, alias: d.name.split(" ")[0], pan: fakePan(i),
      city: d.city, pincode: d.city === "Pune" ? "411057" : d.city === "Mysuru" ? "570016" : "560103",
      contact_phone: null, accounting_poc: `${d.founder[0]} (accounts)`, collection_poc: d.founder[0],
      poc_name: d.founder[0], poc_email: founderMail, poc_job_title: d.founder[1],
      tenant_status: d.status ?? "ACTIVE", unit_type: d.allot.some((a) => a.plan !== "ws") ? "Cabin + desks" : "Desks",
      space_type: d.allot.some((a) => a.plan === "suite") ? "Suite" : d.allot.some((a) => a.plan !== "ws") ? "Cabin" : "Open desk",
      lock_in_months: 6, lock_in_end: addDays(addMonths(start.slice(0, 8) + "01", 6), -1), notice_days: d.status ? 60 : 90,
      notice_date: d.status ? addDays(today, -20) : null, payment_due_day: 7, rent_free_days: d.months > 12 ? 15 : 0,
      security_deposit: rent * 2, deposit_months: 2, handover_date: start, actual_handover_date: start,
      agreement_signed: !d.pendingLease, agreement_registered: d.months > 6, agreement_reg_no: d.months > 6 ? `SAMPLE/REG/${2100 + i}` : null,
      agreement_reg_date: d.months > 6 ? start : null, stamp_duty: d.months > 6 ? 500 : null, source: pick(["Website", "Referral", "Accelerator programme", "Event"]),
      lease_approved_at: d.pendingLease ? null : now,
    };
    startups.push(row);
    sById[d.key] = row;
    const founderId = person(d.key === "nimbus" ? demoUserId("founder") : stableId(founderMail), d.founder[0], founderMail, "FOUNDER", id);
    team[d.key] = [founderId];
    d.members.forEach(([n], j) => {
      const mail = d.key === "nimbus" && j === 0 ? DEMO_ACCOUNTS.member.email : email(n, d.domain);
      team[d.key]!.push(person(d.key === "nimbus" && j === 0 ? demoUserId("member") : stableId(mail), n, mail, "MEMBER", id));
    });

    for (const a of d.allot) {
      const aId = uuid();
      const plan = PLANS.find((p) => p.key === a.plan)!;
      const aStart = a.startedMonthsAgo !== undefined ? monthAgo(a.startedMonthsAgo) : start;
      const aEnd = a.endedMonthsAgo !== undefined ? addDays(monthAgo(a.endedMonthsAgo), -1) : d.status ? end : null;
      const price = a.price ?? plan.price;
      const esc = d.key === "vidya" ? { escalation_pct: 5, escalation_start: addMonths(start.slice(0, 8) + "01", 12), escalation_every_months: 12 } : {};
      allotments.push({ id: aId, org_id: orgId, startup_id: id, seat_plan_id: planId[`${a.prop}:${a.plan}`], quantity: a.seats.length, monthly_price: price,
        start_date: aStart, end_date: aEnd, note: a.endedMonthsAgo !== undefined ? "Moved to a team cabin" : null, ...esc });
      for (const s of a.seats) allotmentSeats.push({ allotment_id: aId, seat_id: seatId[`${a.floor}:${s}`], org_id: orgId, during: "empty" });
      allotList.push({ startup: d.key, plan: planId[`${a.prop}:${a.plan}`]!, planName: plan.name, prop: PROPERTIES.find((p) => p.key === a.prop)!.name,
        quantity: a.seats.length, price, start: aStart, end: aEnd, escPct: Number(esc.escalation_pct ?? 0), escStart: esc.escalation_start ?? null, escEvery: esc.escalation_every_months ?? 0 });
    }

    // Security deposit: two months' rent, in two instalments.
    const dep = Number(row.security_deposit);
    if (d.pendingLease) {
      deposits.push({ startup_id: id, kind: "COLLECT", due_date: addDays(today, 7), amount: dep, received: false, received_date: null, description: "Security deposit" });
    } else if (d.key === "kala") {
      deposits.push({ startup_id: id, kind: "COLLECT", due_date: start, amount: dep / 2, received: true, received_date: start, description: "First instalment" });
      deposits.push({ startup_id: id, kind: "COLLECT", due_date: addDays(today, -5), amount: dep / 2, received: false, received_date: null, description: "Second instalment" });
    } else {
      deposits.push({ startup_id: id, kind: "COLLECT", due_date: start, amount: dep, received: true, received_date: start, description: "Security deposit" });
    }
  });
  terms.push(
    { startup_id: sById.nimbus!.id, kind: "CREDIT", applies_to: "USAGE", start_month: monthAgo(3), end_month: addMonths(month0, 8), value: 360, remarks: "Clean-energy accelerator bonus", is_active: true },
    { startup_id: sById.pulse!.id, kind: "CREDIT", applies_to: "USAGE", start_month: monthAgo(2), end_month: addMonths(month0, 9), value: 120, remarks: "Health-tech cohort bonus", is_active: true },
    { startup_id: sById.kala!.id, kind: "DISCOUNT_PCT", applies_to: "RENT", start_month: monthAgo(4), end_month: addMonths(month0, 1), value: 10, remarks: "Women founders programme", is_active: true },
    { startup_id: sById.prompt!.id, kind: "FLAT", applies_to: "RENT", start_month: month0, end_month: month0, value: 5000, remarks: "Welcome offer", is_active: true },
  );

  // ---- KYC documents
  const docTypes = [
    ["Agreement", "LEGAL", true, true], ["Aadhaar of Directors", "KYC", true, false], ["PAN Card of Directors", "KYC", true, false],
    ["Company PAN Card", "KYC", true, false], ["Company Incorporation Certificate", "KYC", true, false], ["GST Certificate", "KYC", false, false],
    ["DPIIT Certificate", "INCUBATION", false, false], ["Extension Letter", "LEGAL", false, false],
  ].map(([name, category, required, renewable], i) => ({ id: uuid(), org_id: orgId, name, category, required, renewable, sort_order: (i + 1) * 10 }));
  const startupDocs: Row[] = [];
  const docFiles: Row[] = [];
  STARTUPS.forEach((d, i) => {
    const s = sById[d.key]!;
    docTypes.forEach((t, j) => {
      if (j >= 7) return;
      const docId = uuid();
      const missing = d.pendingLease ? j > 1 : (i + j) % 9 === 4;
      const toVerify = !missing && (d.months < 9 ? j % 3 === 2 : (i * 3 + j) % 11 === 5);
      const optionalSkip = !t.required && (i + j) % 3 === 0;
      startupDocs.push({
        id: docId, startup_id: s.id, document_type_id: t.id, applicable: !optionalSkip,
        expected_date: missing ? addDays(today, (i + j) % 2 ? 10 : -6) : null,
        valid_until: t.renewable && !missing ? (d.key === "anna" ? addDays(today, 18) : (s.contract_end as string)) : null,
        verified_at: !missing && !toVerify && !optionalSkip ? now : null, verified_by: !missing && !toVerify && !optionalSkip ? adminId : null,
        note: missing ? "Founder will share after the board meeting" : null,
      });
      if (!missing && !optionalSkip)
        docFiles.push({ startup_id: s.id, startup_document_id: docId, path: `demo/files/${docId}.pdf`, file_name: `${t.name} - ${d.name}.pdf`.slice(0, 120),
          mime_type: "application/pdf", size_bytes: 48213 + i * 911 + j * 77, uploaded_by: team[d.key]![0] });
    });
  });

  // ---- Bookings: last five months, this month and the next two weeks
  const liveBookings: Row[] = [];
  const rooms = spaces.map((s) => s as Row & { name: string; requires_approval: boolean; startups_can_book: boolean; outsiders_allowed: boolean; property_id: string });
  const weight = { nimbus: 2, ledger: 5, route: 4, orbit: 4, pulse: 3, krishi: 3, vidya: 3, kala: 2, anna: 2, prompt: 2 } as Record<string, number>;
  const pool = Object.entries(weight).flatMap(([k, w]) => Array<string>(w).fill(k));
  const purposes = ["Investor call", "Sprint planning", "Customer demo", "Hiring interview", "Board meeting", "Weekly review", "Design review",
    "Partner meeting", "Team stand-up", "Mentor session", "Pitch practice", "Vendor discussion", "Product walkthrough"];
  const hallPurposes = ["Demo day rehearsal", "Founder meetup", "Workshop: fundraising basics", "Hackathon", "Town hall"];
  const externals = ["Sample Bank Ltd · workshop", "City Angels Network · pitch night", "Sample University · seminar", "Acme Consulting · offsite"];
  const startDay = addDays(monthAgo(5), 0);
  const endDay = addDays(today, 14);
  for (let day = startDay; day <= endDay; day = addDays(day, 1)) {
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (dow === 0) continue;
    const future = day > today;
    const isToday = day === today;
    for (const room of rooms) {
      const big = ["CONFERENCE_HALL", "COURTYARD"].includes(room.category as string);
      const booth = room.category === "TELEPHONE_BOOTH";
      const chance = big ? 0.07 : booth ? 0.25 : room.category === "BOARDROOM" ? 0.3 : 0.35;
      if (dow === 6 && !big) continue;
      if (rand() > chance * (future ? 0.55 : 1)) continue;
      const count = big ? 1 : 1 + Math.floor(rand() * 2);
      let hour = 9 + Math.floor(rand() * (big ? 6 : 7));
      for (let k = 0; k < count && hour < 18; k++) {
        const len = big ? 3 + Math.floor(rand() * 4) : booth ? 0.5 + Math.floor(rand() * 2) * 0.5 : 1 + Math.floor(rand() * 3) * 0.5;
        const startMin = hour * 60 + (rand() < 0.5 ? 0 : 30);
        const endMin = Math.min(startMin + len * 60, 20 * 60);
        hour = Math.ceil(endMin / 60) + 1 + Math.floor(rand() * 3);
        const startIso = istAt(day, startMin);
        const endIso = istAt(day, endMin);
        const external = room.outsiders_allowed && big && rand() < 0.45;
        let status = room.requires_approval ? "APPROVED" : "AUTO_APPROVED";
        if (future && room.requires_approval && rand() < 0.6) status = "PENDING_APPROVAL";
        else if (!future && !isToday && rand() < 0.04) status = "CANCELLED";
        else if (!future && room.requires_approval && rand() < 0.05) status = "REJECTED";
        if (external) {
          liveBookings.push({ s: room.id, u: adminId, a: startIso, b: endIso, p: "Venue hire", t: status, x: pick(externals) });
          continue;
        }
        const key = pick(pool);
        const s = sById[key]!;
        if ((s.contract_start as string) > day || (s.contract_end as string) < day) continue;
        const ownTeam = team[key]!;
        const teamOnly = !room.startups_can_book;
        const userId = teamOnly ? pick([adminId, staffId]) : rand() < 0.55 ? ownTeam[0]! : pick(ownTeam);
        if (teamOnly && status === "PENDING_APPROVAL") status = "APPROVED";
        liveBookings.push({ s: room.id, k: s.id, u: userId, a: startIso, b: endIso, p: big ? pick(hallPurposes) : pick(purposes), t: status });
      }
    }
  }
  // A few of the incubator's own events (no startup, no credits).
  for (const n of [1, 2, 3]) {
    const day = addDays(monthAgo(n), 17);
    liveBookings.push({ s: spaceId["Event Hall"], u: staffId, a: istAt(day, 16 * 60), b: istAt(day, 19 * 60), p: "Monthly community meetup", t: "APPROVED" });
  }
  // The sample team member's own bookings, so their dashboard and "My bookings" aren't empty.
  // Pushed last so they win any clash in dedupeOverlaps (which keeps later rows).
  {
    const kiran = demoUserId("member");
    const nimbus = sById["nimbus"]!;
    const weekday = (d: string) => ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay());
    const own = (room: string, day: string, from: number, mins: number, purpose: string) =>
      liveBookings.push({ s: spaceId[room], k: nimbus.id, u: kiran, a: istAt(day, from), b: istAt(day, from + mins), p: purpose, t: "AUTO_APPROVED" });
    for (let w = 1; w <= 8; w++) {
      const day = addDays(today, -7 * w + 1);
      if (weekday(day)) own(w % 2 ? "Phone Booth 1A" : "Phone Booth G1", day, 10 * 60, 30, w % 2 ? "Investor call" : "Vendor call");
    }
    const plan: [string, number, number, string][] = [
      ["Meeting Room 1A", 11 * 60, 60, "Sprint planning"],
      ["Phone Booth 1A", 15 * 60, 30, "Customer call"],
      ["Meeting Room 1B", 14 * 60, 90, "Design review"],
      ["Phone Booth G1", 10 * 60 + 30, 30, "Interview"],
    ];
    let day = today;
    for (const [room, from, mins, purpose] of plan) {
      do day = addDays(day, 1 + (purpose === "Customer call" ? 0 : 1)); while (!weekday(day));
      own(room, day, from, mins, purpose);
    }
  }
  dedupeOverlaps(liveBookings);

  // ---- Invoices: rent for the last five months (issued), payments, a credit note
  const invoices: Row[] = [];
  const payments: Row[] = [];
  const counters = new Map<string, number>();
  const nextNo = (series: string, prefix: string, date: string) => {
    const key = `${fy(date)}|${series}`;
    const n = (counters.get(key) ?? 0) + 1;
    counters.set(key, n);
    return `${prefix}/${fy(date)}/${String(n).padStart(4, "0")}`;
  };
  const termRows = terms as { startup_id: string; kind: string; applies_to: string; value: number; remarks: string; start_month: string; end_month: string }[];
  const makeInvoice = (s: Row, type: string, month: string, lines: InvoiceLine[], date: string, issued: boolean, ref?: string) => {
    const net = round2(lines.reduce((x, l) => x + l.amount, 0));
    const t = taxes(net, orgRow, (s.state as string) ?? org.state);
    const id = uuid();
    const series = type === "CREDIT_NOTE" ? "CN" : "INV";
    invoices.push({
      id, org_id: orgId, startup_id: s.id, invoice_type: type, service_month: month, status: issued ? "ISSUED" : "DRAFT",
      invoice_no: issued ? nextNo(series, series === "CN" ? org.credit_note_prefix : org.invoice_prefix, date) : null,
      invoice_date: date, due_date: addDays(date, org.payment_terms_days), tenant_code: s.tenant_code, bill_to_name: s.legal_name,
      bill_to_address: s.billing_address, bill_to_gstin: s.gstin, place_of_supply: s.state, lines, net_amount: net,
      cgst: t.cgst, sgst: t.sgst, igst: t.igst, total: t.total, created_by: adminId, issued_at: issued ? istToISO(date, "11:00") : null,
      ref_invoice_id: ref ?? null,
    });
    return { id, net, total: t.total, date };
  };
  const unpaid = new Set(["anna", "kala"]);
  for (let n = 5; n >= 1; n--) {
    const month = monthAgo(n);
    const monthEnd = addDays(addMonths(month, 1), -1);
    const days = Number(monthEnd.slice(8, 10));
    const date = addDays(month, 1);
    for (const d of STARTUPS) {
      const s = sById[d.key]!;
      const lines: InvoiceLine[] = [];
      for (const a of allotList.filter((x) => x.startup === d.key && x.start <= monthEnd && (!x.end || x.end >= month))) {
        const from = a.start > month ? a.start : month;
        const to = a.end && a.end < monthEnd ? a.end : monthEnd;
        const span = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
        const full = span >= days;
        const esc = escalatedPrice(a.price, a.escPct, a.escStart, a.escEvery, month);
        lines.push({
          description: `${a.planName} · ${a.prop}${full ? "" : ` (${span} of ${days} days)`}${esc.steps ? ` · incl. ${a.escPct}% escalation` : ""}`,
          quantity: a.quantity, rate: esc.price, amount: Math.round(a.quantity * esc.price * (full ? 1 : span / days)),
        });
      }
      if (!lines.length) continue;
      const active = termRows.filter((t) => t.startup_id === s.id && t.start_month <= month && t.end_month >= month && t.kind !== "CREDIT");
      const inv = makeInvoice(s, "CONTRACTED", month, [...lines, ...discountLines(lines, active, "RENT")], date, true);
      // Paid within the terms, less 10% TDS; two startups are behind on last month.
      if (n === 1 && unpaid.has(d.key)) continue;
      if (n === 1 && d.key === "orbit") {
        payments.push({ startup_id: s.id, invoice_id: inv.id, received_on: addDays(date, 9), amount: round2((inv.total - inv.net * 0.1) / 2), tds_amount: 0, mode: "NEFT", reference: `UTR${String(880000 + invoices.length)}`, note: "Part payment" });
        continue;
      }
      if (inv.date > today) continue;
      payments.push({ startup_id: s.id, invoice_id: inv.id, received_on: addDays(date, 4 + Math.floor(rand() * 9)), amount: round2(inv.total - inv.net * 0.1),
        tds_amount: round2(inv.net * 0.1), mode: pick(["NEFT", "NEFT", "RTGS", "UPI", "CHEQUE"]), reference: `UTR${String(880000 + invoices.length)}`, note: null });
    }
    // Venue hire and other one-off charges.
    if (n === 3) {
      const s = sById.route!;
      makeInvoice(s, "MANUAL", month, [{ description: "Event Hall hire · product launch (half day)", quantity: 1, rate: 22000, amount: 22000 },
        { description: "AV technician", quantity: 4, rate: 750, amount: 3000 }], addDays(month, 20), true);
    }
  }
  // Credit note: AC outage on the second floor of Innovation Tower three months ago.
  const ledgerInv = invoices.find((x) => x.startup_id === sById.ledger!.id && x.service_month === monthAgo(3))!;
  makeInvoice(sById.ledger!, "CREDIT_NOTE", monthAgo(3), [{ description: "Rent credit · air-conditioning outage (3 days)", quantity: 1, rate: 9000, amount: 9000 }],
    addDays(monthAgo(2), 5), true, ledgerInv.id as string);
  // This month's rent: two drafts are waiting to be issued.
  for (const key of ["nimbus", "pulse"]) {
    const s = sById[key]!;
    const lines = allotList.filter((a) => a.startup === key && !a.end).map((a) => ({ description: `${a.planName} · ${a.prop}`, quantity: a.quantity, rate: a.price, amount: a.quantity * a.price }));
    makeInvoice(s, "CONTRACTED", month0, lines, month0, false);
  }
  const invoiceCounters = [...counters].map(([key, last_no]) => {
    const [f, series] = key.split("|");
    return { org_id: orgId, fy: f, series, last_no };
  });

  // ---- Other charges (consumption) for last month and this month, not yet invoiced
  const consumptions: Row[] = [];
  for (const [n, month] of [[1, monthAgo(1)], [0, month0]] as const) {
    for (const d of STARTUPS) {
      const s = sById[d.key]!;
      if ((s.contract_start as string) > addDays(addMonths(month, 1), -1)) continue;
      const add = (head: string, description: string, quantity: number, unit: number) =>
        consumptions.push({ startup_id: s.id, month, revenue_head: head, description, quantity, unit_price: unit, amount: round2(quantity * unit), source: "MANUAL", chargeable: true, created_by: adminId });
      if (rand() < 0.7) add("Printing", "Colour and B/W printing", 120 + Math.floor(rand() * 600), 2);
      if (d.allot.some((a) => a.plan !== "ws")) add("Electricity", "Cabin sub-meter reading", 180 + Math.floor(rand() * 260), 9.5);
      if (rand() < 0.5) add("Parking", "Car parking passes", 1 + Math.floor(rand() * 3), 1500);
      if (n === 1 && rand() < 0.3) add("Courier", "Courier and dispatch", 1, 350 + Math.floor(rand() * 600));
    }
  }

  // ---- Join requests waiting at the door
  const joinRequests = [
    { startup_name: "Greenleaf Packaging", founder_name: "Nisha Agarwal", email: "nisha@greenleaf.example.com", team_size: 4, website: null, message: "Compostable packaging for cloud kitchens. Looking for 4 desks from next month.", status: "PENDING" },
    { startup_name: "Tarang Audio Labs", founder_name: "Rahul Iyer", email: "rahul@tarangaudio.example.com", team_size: 6, website: null, message: "Hardware startup building hearing-care devices. Interested in a team cabin.", status: "PENDING" },
    { startup_name: "Saathi Care", founder_name: "Mehul Shah", email: "mehul@saathicare.example.com", team_size: 2, website: null, message: "Elder-care marketplace, pre-seed.", status: "PENDING" },
    { startup_name: "QuickBill POS", founder_name: "Asha Rani", email: "asha@quickbill.example.com", team_size: 3, website: null, message: "POS software for kirana stores.", status: "DECLINED" },
  ].map((j, i) => ({ ...j, org_id: orgId, created_at: new Date(Date.now() - (i + 1) * 2.5 * 86400_000).toISOString() }));

  const withOrg = (rows: Row[]) => rows.map((r) => ({ org_id: orgId, ...r }));
  return {
    organizations: [org],
    auth_users: authUsers,
    properties,
    spaces,
    startups,
    users,
    seat_plans: seatPlans,
    buildings,
    floors,
    units,
    seats,
    allotments,
    allotment_seats: allotmentSeats,
    document_types: docTypes,
    startup_documents: withOrg(startupDocs),
    document_files: withOrg(docFiles),
    credit_terms: withOrg(terms),
    deposit_entries: withOrg(deposits),
    invoices,
    invoice_counters: invoiceCounters,
    consumptions: withOrg(consumptions),
    payments: withOrg(payments),
    join_requests: joinRequests,
    live_bookings: liveBookings,
  };
}

/** Drops bookings that would overlap an active booking of the same room. */
function dedupeOverlaps(bookings: Row[]) {
  const active = new Set(["AUTO_APPROVED", "PENDING_APPROVAL", "APPROVED"]);
  const taken = new Map<string, [string, string][]>();
  for (let i = bookings.length - 1; i >= 0; i--) {
    const b = bookings[i]!;
    if (!active.has(b.t as string)) continue;
    const s = b.a as string; // all in +05:30, so text order is time order
    const e = b.b as string;
    const list = taken.get(b.s as string) ?? [];
    if (list.some(([a, z]) => s < z && a < e)) bookings.splice(i, 1);
    else taken.set(b.s as string, [...list, [s, e]]);
  }
}
