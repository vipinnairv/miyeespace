/** Small readers for FormData fields: trimmed text or null, numbers, dates, ticks. */

export type FieldError = { field: string; message: string };

export function readForm(formData: FormData) {
  const errors: FieldError[] = [];
  const raw = (key: string) => String(formData.get(key) ?? "").trim();
  const text = (key: string, max = 200) => {
    const v = raw(key);
    if (v.length > max) errors.push({ field: key, message: `Keep it under ${max} characters.` });
    return v || null;
  };
  const upper = (key: string, max = 40) => text(key, max)?.toUpperCase() ?? null;
  const num = (key: string, label: string, { min = 0, max = 1e12 }: { min?: number; max?: number } = {}) => {
    const v = raw(key).replace(/,/g, "");
    if (!v) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < min || n > max) {
      errors.push({ field: key, message: `${label} must be a number from ${min} to ${max}.` });
      return null;
    }
    return n;
  };
  const int = (key: string, label: string, range?: { min?: number; max?: number }) => {
    const n = num(key, label, range);
    if (n !== null && !Number.isInteger(n)) {
      errors.push({ field: key, message: `${label} must be a whole number.` });
      return null;
    }
    return n;
  };
  const date = (key: string, label: string) => {
    const v = raw(key);
    if (!v) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) {
      errors.push({ field: key, message: `${label}: pick a valid date.` });
      return null;
    }
    return v;
  };
  const month = (key: string, label: string) => {
    const v = raw(key);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) {
      errors.push({ field: key, message: `${label}: pick a month.` });
      return null;
    }
    return `${v}-01`;
  };
  const tick = (key: string) => formData.get(key) === "on" || formData.get(key) === "true";
  const pattern = (key: string, re: RegExp, message: string, max = 40) => {
    const v = upper(key, max);
    if (v && !re.test(v)) errors.push({ field: key, message });
    return v;
  };
  const emails = (key: string, label: string) => {
    const v = raw(key);
    if (!v) return null;
    const list = v.split(/[,;\s]+/).filter(Boolean).map((e) => e.toLowerCase());
    const bad = list.find((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
    if (bad) errors.push({ field: key, message: `${label}: "${bad}" is not an email address.` });
    return list.join(", ");
  };
  return { raw, text, upper, num, int, date, month, tick, pattern, emails, errors };
}

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const TAN_RE = /^[A-Z]{4}[0-9]{5}[A-Z]$/;
export const CIN_RE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
export const GSTIN_RE = /^[0-9A-Z]{15}$/;
