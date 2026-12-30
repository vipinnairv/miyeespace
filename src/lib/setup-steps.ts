/** Getting-started steps shown by the setup wizard and the dashboard cards. Plain data, used on server and client. */

export type SetupStep = {
  id: string;
  title: string;
  /** One line: why it matters. */
  why: string;
  /** What to do, in order. */
  how: string[];
  href: string;
  linkLabel: string;
  /** Can't be checked from data: the person ticks it. */
  manual?: boolean;
  /** Not needed to finish setup. */
  optional?: boolean;
};

export const ADMIN_STEPS: SetupStep[] = [
  {
    id: "details",
    title: "Add your organisation's details",
    why: "Your address and GST details print on every invoice.",
    how: ["Open Settings & branding.", "Fill in the address, city and state.", "Add your GSTIN, GST rate and invoice number prefix.", "Click Save."],
    href: "/admin/settings",
    linkLabel: "Open Settings & branding",
  },
  {
    id: "branding",
    title: "Add your logo and colour",
    why: "Startups see your brand on the sign-in page and across the app.",
    how: ["In Settings & branding, upload your logo.", "Pick your brand colour.", "Write a short welcome message for the sign-in page."],
    href: "/admin/settings",
    linkLabel: "Open Settings & branding",
  },
  {
    id: "property",
    title: "Name your building and set the credit value",
    why: "Each building has its own credit price and free-credit rule.",
    how: ["Open Properties & pricing.", "Rename “Main campus” to your building's name, or add your buildings.", "Set the credit value (the rupee price of one meeting-room credit).", "Choose how startups get free credits each month."],
    href: "/admin/properties",
    linkLabel: "Open Properties & pricing",
  },
  {
    id: "plans",
    title: "Add seat plans and rents",
    why: "Seat plans are what startups rent: a workstation, a 6-seat cabin, a suite.",
    how: ["Open a property.", "Add each seat plan with its seats, monthly price and how many exist in the building.", "Save the property."],
    href: "/admin/properties",
    linkLabel: "Open Properties & pricing",
  },
  {
    id: "rooms",
    title: "Check your meeting rooms",
    why: "These are the rooms startups and your team can book. A few starter rooms are added for you.",
    how: ["Open Space inventory. Rename, edit or turn off the starter rooms to match yours, and click Add space for any others.", "Set the capacity and credits per hour.", "Tick Needs approval for rooms you want to approve (for example the boardroom).", "Add photos so people know what they're booking."],
    href: "/admin/spaces",
    linkLabel: "Open Space inventory",
  },
  {
    id: "floors",
    title: "Upload your floor plans",
    why: "The floor map then shows who sits where, live.",
    how: ["Open Floors & seats and add a floor under your building.", "On the floor page, upload the AutoCAD drawing (DXF) or an image of the plan.", "Check the seats found, then save. Fine-tune in Place seats on plan."],
    href: "/admin/floors",
    linkLabel: "Open Floors & seats",
  },
  {
    id: "startups",
    title: "Add your startups",
    why: "Each startup gets its own login, credits and invoices.",
    how: ["Open Startups.", "Click Add startup for one, or Bulk upload to add many from Excel.", "Add each founder's name and email."],
    href: "/admin/startups",
    linkLabel: "Open Startups",
  },
  {
    id: "billing",
    title: "Fill in each startup's billing details",
    why: "Legal name and billing address are needed on invoices.",
    how: ["Open a startup, then the Company & KYC tab.", "Add the legal name, billing address, GSTIN and invoice email.", "Click Save company details."],
    href: "/admin/startups",
    linkLabel: "Open Startups",
  },
  {
    id: "allot",
    title: "Allot seats to startups",
    why: "Allotted seats appear on the floor map and on the monthly rent invoice.",
    how: ["Open a startup, then the Rent & credits tab.", "Choose a seat plan, quantity and start date.", "Pick the exact seats (or Next free seat), then click Allot."],
    href: "/admin/startups",
    linkLabel: "Open Startups",
  },
  {
    id: "team",
    title: "Add your team",
    why: "Staff can book rooms for the incubator, startups and guests.",
    how: ["Open People & access.", "Add each person with their role (Admin or Staff) and an optional first password."],
    href: "/admin/people",
    linkLabel: "Open People & access",
    optional: true,
  },
  {
    id: "share",
    title: "Share your sign-in link",
    why: "Everyone signs in from your own branded page.",
    how: ["Copy your sign-in link below.", "Send it to your startups and team by email or WhatsApp."],
    href: "/admin/settings",
    linkLabel: "Open Settings & branding",
    manual: true,
  },
  {
    id: "invoices",
    title: "Make your first invoices (at month end)",
    why: "Rent and meeting-room invoices are prepared for you each month.",
    how: ["At month end, open Consumption and click Push bookings.", "Open Invoices, choose the month and type, and click Make drafts.", "Check the drafts and click Issue."],
    href: "/admin/invoices",
    linkLabel: "Open Invoices",
    optional: true,
  },
];

export const FOUNDER_STEPS: SetupStep[] = [
  { id: "book", title: "Book your first meeting room", why: "Free credits cover your room bookings each month.", how: ["Open Book a space.", "Pick a date and time, choose a free room and confirm."], href: "/spaces", linkLabel: "Book a space" },
  { id: "credits", title: "Check your free credits", why: "See what's left this month and anything billed.", how: ["Open Credit ledger."], href: "/credits", linkLabel: "Open Credit ledger", manual: true },
  { id: "team", title: "Add your team members", why: "Your team can then book rooms themselves.", how: ["Open Team.", "Add each member's name and email."], href: "/team", linkLabel: "Open Team" },
  { id: "documents", title: "Upload your KYC documents", why: "Your incubator needs these for your agreement and invoices.", how: ["Open Documents.", "Upload a file under each document asked for."], href: "/documents", linkLabel: "Open Documents" },
  { id: "map", title: "Find your seats on the floor map", why: "See where your team sits.", how: ["Open Floor map. Your seats are highlighted."], href: "/floor-map", linkLabel: "Open Floor map", manual: true },
];

export const MEMBER_STEPS: SetupStep[] = [
  FOUNDER_STEPS[0]!,
  { id: "bookings", title: "See your bookings", why: "Cancel a booking you no longer need; the credits come back.", how: ["Open My bookings."], href: "/bookings", linkLabel: "Open My bookings", manual: true },
  FOUNDER_STEPS[4]!,
];

/** Required steps only, for the progress count. */
export const required = (steps: SetupStep[]) => steps.filter((s) => !s.optional);
