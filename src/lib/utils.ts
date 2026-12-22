import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const IST = "Asia/Kolkata";
const IST_OFFSET = "+05:30";

/** Today's date in IST as YYYY-MM-DD. */
export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date());
}

/** First day of the IST month containing `date` (YYYY-MM-DD) as YYYY-MM-01. */
export function monthStartIST(date: string = todayIST()): string {
  return `${date.slice(0, 7)}-01`;
}

/** "2027-01-15" + "10:30" → ISO timestamp pinned to IST. */
export function istToISO(date: string, time: string): string {
  return new Date(`${date}T${time}:00${IST_OFFSET}`).toISOString();
}

/** Add whole days to a YYYY-MM-DD string. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Add whole months to a YYYY-MM-01 string. */
export function addMonths(month: string, months: number): string {
  const d = new Date(`${month.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** Minutes since IST midnight right now. */
export function nowMinutesIST(): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

/** 630 → "10:30 AM" */
export function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** 630 → "10:30" */
export function minutesToHHMM(mins: number): string {
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}

export function isValidDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit", hour12: true });
const monthFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long", year: "numeric" });

export const formatDate = (iso: string | Date) => dateFmt.format(new Date(iso));
export const formatTime = (iso: string | Date) => timeFmt.format(new Date(iso));
export const formatMonth = (yyyyMm01: string) => monthFmt.format(new Date(`${yyyyMm01}T00:00:00Z`));
export const formatRange = (start: string, end: string) =>
  `${formatDate(start)} · ${formatTime(start)} – ${formatTime(end)}`;

export function formatCredits(n: number): string {
  return Number(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** 1 → "1 credit", 2.5 → "2.5 credits" */
export function creditsLabel(n: number): string {
  return `${formatCredits(n)} ${Number(n) === 1 ? "credit" : "credits"}`;
}

const istDateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: IST, day: "2-digit", month: "2-digit", year: "numeric" });
const istTimeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** ISO timestamp → "08-12-2026" in IST (the dd-mm-yyyy Excel files use). */
export const istDate = (iso: string) => istDateFmt.format(new Date(iso)).replace(/\//g, "-");
/** ISO timestamp → "14:30" in IST. */
export const istTime = (iso: string) => istTimeFmt.format(new Date(iso));
/** "2026-12-08" → "08-12-2026" */
export const ddmmyyyy = (date: string) => `${date.slice(8, 10)}-${date.slice(5, 7)}-${date.slice(0, 4)}`;
/** Hours between two ISO timestamps, to 2 decimals. */
export const hoursBetween = (a: string, b: string) =>
  Math.round(((new Date(b).getTime() - new Date(a).getTime()) / 3_600_000) * 100) / 100;
