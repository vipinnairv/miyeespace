/** "Help for this page": short, task-focused help, matched by route and role. */
import type { Enums } from "@/types/database.types";

type Role = Enums<"user_role">;
export type HelpTopic = {
  title: string;
  about: string;
  steps?: { title: string; items: string[] }[];
  tips?: string[];
  related?: { href: string; label: string }[];
};
type Entry = { path: RegExp; roles?: Role[]; topic: HelpTopic };

const STARTUP: Role[] = ["FOUNDER", "MEMBER"];

const ENTRIES: Entry[] = [
  {
    path: /^\/dashboard$/,
    roles: ["ADMIN"],
    topic: {
      title: "Admin dashboard",
      about: "Your home page: requests waiting for approval, today's bookings, active startups and extra credits to bill this month.",
      steps: [{ title: "Every day", items: ["Check Awaiting approval and approve or reject requests.", "Look at Today's schedule for the day's bookings."] }],
      tips: ["New here? The Setup guide walks you through setting up your incubator step by step."],
      related: [{ href: "/admin/setup", label: "Setup guide" }, { href: "/admin/approvals", label: "Approvals" }],
    },
  },
  {
    path: /^\/dashboard$/,
    roles: ["STAFF"],
    topic: {
      title: "Staff dashboard",
      about: "Your upcoming bookings and quick links. Staff bookings don't use startup credits.",
      steps: [{ title: "Book a room", items: ["Click Book a space.", "Under Book for, choose the organisation, a startup (uses its credits) or an outside party (charged in rupees)."] }],
      related: [{ href: "/spaces", label: "Book a space" }, { href: "/calendar", label: "Booking calendar" }],
    },
  },
  {
    path: /^\/dashboard$/,
    roles: STARTUP,
    topic: {
      title: "Your dashboard",
      about: "Free credits left this month, your upcoming bookings and quick links to book a room. The bar at the top always shows credits left.",
      steps: [{ title: "Book a room", items: ["Click Book a space, or a room under Quick book.", "Pick a free time, choose how long, and confirm."] }],
      tips: ["One credit is one hour of a standard meeting room. Bigger rooms use more credits per hour.", "Free credits don't carry over to next month."],
      related: [{ href: "/spaces", label: "Book a space" }, { href: "/bookings", label: "My bookings" }],
    },
  },
  {
    path: /^\/spaces$/,
    topic: {
      title: "Book a space",
      about: "All rooms you can book, with photos, size, credits per hour and whether approval is needed.",
      steps: [{ title: "Find a free room", items: ["Pick a date, start and end time.", "Rooms free at that time show first.", "Click a room to book it."] }],
      tips: ["Rooms marked Needs approval are held until an admin approves them."],
    },
  },
  {
    path: /^\/spaces\/[^/]+$/,
    topic: {
      title: "Booking a room",
      about: "Pick a time and confirm. The box on the right shows the cost before you confirm.",
      steps: [{ title: "Book", items: ["Click a free start time (grey times are taken).", "Choose how long you need.", "Write the purpose.", "Click Confirm booking."] }],
      tips: ["Admins and staff can book for the organisation, a startup or an outside party under Book for.", "Two people can never book the same room at the same time."],
    },
  },
  {
    path: /^\/floor-map$/,
    topic: {
      title: "Floor map",
      about: "Which seats are occupied, by whom and since when. Your own startup's seats are highlighted.",
      steps: [{ title: "Use the map", items: ["Choose a floor and a date.", "Hover over or tap a seat to see who sits there.", "Search for a seat, unit or startup, or filter to vacant, occupied or rooms.", "Switch between Plan and Seats (a list)."] }],
      related: [{ href: "/admin/floors", label: "Floors & seats (admins)" }],
    },
  },
  {
    path: /^\/calendar$/,
    topic: {
      title: "Booking calendar",
      about: "Every room's bookings by day, week or month, so you see at a glance what is free.",
      steps: [{ title: "Use the calendar", items: ["Switch between Month, Week, Day and List at the top right.", "Use the arrows or Today to move.", "Pick a building to show only its rooms."] }],
    },
  },
  {
    path: /^\/bookings$/,
    roles: ["ADMIN"],
    topic: {
      title: "All bookings",
      about: "Every booking in your incubator, upcoming and past, with the month's table and Excel export.",
      steps: [{ title: "Common tasks", items: ["Cancel a booking if needed: credits go back to the startup.", "Use the month view and Export Excel for your accounts."] }],
    },
  },
  {
    path: /^\/bookings$/,
    topic: {
      title: "My bookings",
      about: "Your upcoming and past bookings.",
      steps: [{ title: "Cancel", items: ["Cancel a booking you no longer need. The credits come back."] }],
    },
  },
  {
    path: /^\/credits$/,
    topic: {
      title: "Credit ledger",
      about: "Every credit given and used this month, and any extra credits billed beyond your free credits.",
      tips: ["Extra credits are charged on your monthly consumption invoice."],
    },
  },
  {
    path: /^\/invoices$/,
    topic: {
      title: "Invoices and statement",
      about: "What you owe, what you've paid and your full statement of account.",
      steps: [{ title: "Common tasks", items: ["Click an invoice number to open it, then Print or save as PDF.", "Questions about an invoice? Contact your incubator's accounts team."] }],
    },
  },
  {
    path: /^\/documents$/,
    topic: {
      title: "Documents",
      about: "The KYC documents your incubator needs from you, with their status.",
      steps: [{ title: "Upload", items: ["Choose files under a document.", "Click Upload.", "Once the incubator verifies a document, it is locked."] }],
      tips: ["Files are private: only your founders and the incubator's admins can open them."],
    },
  },
  {
    path: /^\/team$/,
    topic: {
      title: "Team",
      about: "Add and manage your team members. Members can book rooms and see their own bookings.",
      steps: [{ title: "Add someone", items: ["Enter their name and email, and optionally a first password.", "Use Set password or Turn off access for any member."] }],
    },
  },
  {
    path: /^\/account$/,
    topic: { title: "My account", about: "Change your own password.", steps: [{ title: "Change password", items: ["Type the new password twice.", "Click Save."] }] },
  },
  {
    path: /^\/admin\/setup$/,
    topic: {
      title: "Setup guide",
      about: "Set up your incubator step by step. Steps tick themselves as you add things, so you can do them in any order.",
      tips: ["Steps the app can't check (like sharing your sign-in link) have a Mark as done button.", "Skip a step for now and come back to it any time."],
    },
  },
  {
    path: /^\/admin\/approvals$/,
    topic: {
      title: "Approvals",
      about: "Bookings for rooms that need approval (such as the boardroom or hall) wait here.",
      steps: [{ title: "Review", items: ["Check who asked, which room and when.", "Click Approve or Reject. The person sees the result in their bookings."] }],
    },
  },
  {
    path: /^\/admin\/startups$/,
    topic: {
      title: "Startups",
      about: "All startups in your incubator with tier, contract dates and status.",
      steps: [{ title: "Add startups", items: ["Click Add startup for one.", "Or Bulk upload to add many from Excel."] }],
      tips: ["A Lease to approve badge means a lease's terms still need a second admin's check."],
    },
  },
  {
    path: /^\/admin\/startups\/(new|import)$/,
    topic: {
      title: "Add startups",
      about: "Add a startup with its founder, or many startups at once from Excel.",
      steps: [
        { title: "One startup", items: ["Fill in the name, tier and contract dates.", "Add the founder's name and email.", "Click Create."] },
        { title: "From Excel", items: ["Download the template and fill one row per startup.", "Upload it, check the preview, then import."] },
      ],
    },
  },
  {
    path: /^\/admin\/startups\/[^/]+$/,
    topic: {
      title: "A startup's page",
      about: "Everything about one startup, in tabs.",
      steps: [
        { title: "The tabs", items: ["Company & KYC: legal name, PAN, GSTIN, billing address and contacts (these print on invoices).", "Lease: terms, lock-in and notice; a second admin approves them.", "Rent & credits: allot seats, rent escalation, extra credits and discounts.", "Security deposit: instalments received and refunded.", "Documents: the KYC checklist.", "Account: statement of account and payments."] },
      ],
      tips: ["When allotting seats, pick the exact seats so they show on the floor map."],
    },
  },
  {
    path: /^\/admin\/documents$/,
    topic: {
      title: "Documents overview",
      about: "All startups and all KYC documents, so you see who still owes what.",
      steps: [{ title: "Common tasks", items: ["Click a startup to open its Documents tab and verify files.", "Add your own document types at the bottom: required, optional or renewable."] }],
    },
  },
  {
    path: /^\/admin\/join-requests$/,
    topic: {
      title: "Join requests",
      about: "Startups that asked to join from your sign-in page.",
      steps: [{ title: "Review", items: ["Check the details.", "Approve to create the startup and its founder, or Decline."] }],
    },
  },
  {
    path: /^\/admin\/people$/,
    topic: {
      title: "People & access",
      about: "Everyone with access: admins, staff, founders and members.",
      steps: [{ title: "Common tasks", items: ["Add a person with their role and an optional first password.", "Set password gives someone a new password straight away.", "Turn off access when someone leaves."] }],
    },
  },
  {
    path: /^\/admin\/spaces(\/new|\/[^/]+)?$/,
    topic: {
      title: "Space inventory",
      about: "Every bookable room, cabin and hall, with its price and rules.",
      steps: [{ title: "Add or edit a space", items: ["Name, type, building, location and capacity.", "Credits per hour, and the rupee rate for outside parties.", "Tick Needs approval for rooms an admin must approve.", "Untick Startups can book for a private room.", "Upload photos."] }],
    },
  },
  {
    path: /^\/admin\/floors$/,
    topic: {
      title: "Floors & seats",
      about: "Your buildings and floors. Each floor has units (workstation bays, cabins, rooms) and seats.",
      steps: [{ title: "Get started", items: ["Add a building, then Add floor under it.", "Open the floor to upload its plan and add seats."] }],
      related: [{ href: "/floor-map", label: "Floor map" }],
    },
  },
  {
    path: /^\/admin\/floors\/import$/,
    topic: { title: "Import seats from Excel", about: "Add units and seats for a floor from a spreadsheet.", steps: [{ title: "Import", items: ["Download the template.", "Fill it, upload it and check the preview."] }] },
  },
  {
    path: /^\/admin\/floors\/[^/]+$/,
    topic: {
      title: "A floor",
      about: "The floor plan, its units and seats, and today's occupancy.",
      steps: [
        { title: "From CAD drawing (DXF)", items: ["In AutoCAD: Save As → AutoCAD DXF.", "Choose the DXF file. Untick layers you don't want on the plan.", "Check the seats found (green: existing, blue: new), set seat type and unit.", "Click Use this plan and seats."] },
        { title: "From image (PNG, JPG)", items: ["Upload a picture of the plan (up to 5 MB).", "Then place seats in Place seats on plan."] },
      ],
      tips: ["Labels such as WS_01, CAB-03 or MR 1 on the drawing become seats automatically.", "Uploading a new drawing later moves seats with the same names and keeps their allotments.", "Only have a PDF? Save the page as PNG and upload it as an image."],
    },
  },
  {
    path: /^\/admin\/floors\/[^/]+\/plan$/,
    topic: {
      title: "Place seats on plan",
      about: "Put each seat where it sits on the plan.",
      steps: [{ title: "Place seats", items: ["Pick a seat in the list.", "Click or drag on the plan where it sits. Corners resize it; arrow keys nudge it.", "Fill an area with a unit places a whole bay in one drag.", "Click Save."] }],
    },
  },
  {
    path: /^\/admin\/properties(\/[^/]+)?$/,
    topic: {
      title: "Properties & pricing",
      about: "Each building has its own credit value, free-credit rule and seat plans.",
      steps: [{ title: "Set up a property", items: ["Credit value: the rupee price of one credit.", "Monthly free credits: how startups get free credits, for example by team size.", "Seat plans: name, seats, monthly price and Units in building (for occupancy reports).", "Click Save property."] }],
      tips: ["Properties are never deleted: untick In use to hide one."],
    },
  },
  {
    path: /^\/admin\/invoices$/,
    topic: {
      title: "Invoices",
      about: "Contracted invoices (seat rent) and consumption invoices (room use beyond free credits and other charges), plus credit and debit notes.",
      steps: [{ title: "Month end", items: ["Choose the month and invoice type, then Make drafts.", "Check the drafts. Fix the startup or charge and make drafts again if needed.", "Click Issue: each gets the next number and can no longer change.", "Print all issued or Export Excel for your accounts."] }],
      tips: ["Billed too much on an issued invoice? Issue a credit note against it."],
      related: [{ href: "/admin/consumption", label: "Consumption" }, { href: "/admin/payments", label: "Payments" }],
    },
  },
  {
    path: /^\/admin\/consumption$/,
    topic: {
      title: "Consumption",
      about: "One-off charges for a month: room use beyond free credits, events, printing, parking and so on.",
      steps: [{ title: "Month end", items: ["Choose the month.", "Click Push bookings to bring in the month's paid room use.", "Add any other charge with Add charge.", "Then make Consumption invoices on the Invoices page."] }],
    },
  },
  {
    path: /^\/admin\/payments$/,
    topic: {
      title: "Payments",
      about: "Collections: outstanding, overdue, received this month and TDS.",
      steps: [{ title: "Record a payment", items: ["Pick the startup and invoice (the amount fills in), date, mode and UTR.", "Enter TDS deducted if the startup deducted tax.", "Who owes what shows unpaid amounts by age."] }],
    },
  },
  {
    path: /^\/admin\/billing$/,
    topic: { title: "Room usage", about: "Meeting-room credits used by each startup this month, and how much is beyond free credits." },
  },
  {
    path: /^\/admin\/reports$/,
    topic: {
      title: "Reports",
      about: "Occupancy, meeting-room use, revenue, startups and contracts ending soon.",
      steps: [{ title: "Use reports", items: ["Pick the month and a building, or All properties.", "Switch tabs for each report.", "Click Export Excel to download what you see."] }],
      tips: ["Occupancy % needs Units in building on each seat plan."],
    },
  },
  {
    path: /^\/admin\/activity$/,
    topic: {
      title: "Activity log",
      about: "Who added, changed or removed something, and when. It covers invoices, payments, deposits, leases, allotments, charges, people, prices and settings.",
      steps: [{ title: "Find a change", items: ["Pick the month.", "Choose a type, such as Payment, and click Show.", "Changed rows show the old value, then the new one."] }],
      tips: ["Phone numbers, emails and tax numbers say only that they changed, not what they were.", "Draft invoices are not logged; the log starts when an invoice is issued."],
    },
  },
  {
    path: /^\/admin\/import$/,
    topic: {
      title: "Import from Excel",
      about: "Bring tenants, meeting room settings and consumption over from your old software.",
      steps: [{ title: "Import safely", items: ["Upload the export as it is; columns are matched by name.", "Keep Check only ticked first: you see what would change, nothing is saved.", "Untick Check only and import again to save."] }],
    },
  },
  {
    path: /^\/admin\/settings$/,
    topic: {
      title: "Settings & branding",
      about: "Your organisation's look, details and invoice settings.",
      steps: [{ title: "Set up", items: ["Upload your logo and pick your brand colour.", "Write the welcome message for your sign-in page.", "Add address, GSTIN, state, invoice prefix and payment days.", "Copy your sign-in link and share it."] }],
    },
  },
];

export function helpFor(pathname: string, role: Role): HelpTopic | null {
  const e = ENTRIES.find((x) => x.path.test(pathname) && (!x.roles || x.roles.includes(role)));
  return e?.topic ?? null;
}
