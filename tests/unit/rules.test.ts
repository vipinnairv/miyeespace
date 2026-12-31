import assert from "node:assert/strict";
import { test } from "node:test";
import { formatBands, parseBands, readBands } from "@/lib/credit-rules";
import { discountLines, escalatedPrice, monthsBetween, rupeesInWords, taxes } from "@/lib/invoices";
import { safeNext } from "@/lib/safe-next";
import { addDays, addMonths, istToISO } from "@/lib/utils";
import type { Tables } from "@/types/database.types";

const org = (gst_rate: number, state: string | null = "Karnataka") => ({ gst_rate, state }) as Tables<"organizations">;
const line = (amount: number) => ({ description: "Seats", quantity: 1, rate: amount, amount });
const term = (kind: string, value: number, applies_to = "RENT") => ({ kind, applies_to, value, remarks: null });

test("sign-in only ever returns to this site", () => {
  assert.equal(safeNext("/admin/reports?month=2026-12"), "/admin/reports?month=2026-12");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "", null, 5]) {
    assert.equal(safeNext(bad), "/dashboard", String(bad));
  }
});

test("GST: same state splits CGST and SGST, another state is IGST", () => {
  assert.deepEqual(taxes(1000, org(18), "Karnataka"), { cgst: 90, sgst: 90, igst: 0, total: 1180 });
  assert.deepEqual(taxes(1000, org(18), "Gujarat"), { cgst: 0, sgst: 0, igst: 180, total: 1180 });
  assert.deepEqual(taxes(1000, org(18), " karnataka "), { cgst: 90, sgst: 90, igst: 0, total: 1180 });
  assert.deepEqual(taxes(1000, org(18), null), { cgst: 90, sgst: 90, igst: 0, total: 1180 });
  assert.deepEqual(taxes(999.99, org(0), "Gujarat"), { cgst: 0, sgst: 0, igst: 0, total: 999.99 });
});

test("rent escalation starts in its month and repeats", () => {
  assert.deepEqual(escalatedPrice(1000, 10, "2026-04-15", 12, "2026-03-01"), { price: 1000, steps: 0 });
  assert.deepEqual(escalatedPrice(1000, 10, "2026-04-15", 12, "2026-04-01"), { price: 1100, steps: 1 });
  assert.deepEqual(escalatedPrice(1000, 10, "2026-04-15", 12, "2027-04-01"), { price: 1210, steps: 2 });
  assert.deepEqual(escalatedPrice(1000, 10, "2026-04-15", 0, "2030-04-01"), { price: 1100, steps: 1 });
  assert.equal(monthsBetween("2026-11-01", "2027-02-01"), 3);
});

test("discounts follow one another and never take a bill below zero", () => {
  const amounts = (terms: ReturnType<typeof term>[]) => discountLines([line(1000)], terms, "RENT").map((l) => l.amount);
  assert.deepEqual(amounts([term("DISCOUNT_PCT", 10), term("FLAT", 100)]), [-100, -100]);
  assert.deepEqual(amounts([term("FLAT", 5000), term("DISCOUNT_PCT", 10)]), [-1000]);
  assert.deepEqual(amounts([term("FLAT", 100, "USAGE")]), []);
  assert.deepEqual(amounts([term("FLAT", 100, "ALL")]), [-100]);
});

test("free-credit bands", () => {
  const bands = parseBands("2=4, 4=5, more=15");
  assert.ok(Array.isArray(bands));
  assert.equal(formatBands(bands), "2=4, 4=5, more=15");
  assert.deepEqual(readBands(JSON.parse(JSON.stringify(bands))), bands);
  for (const bad of ["", "4=5, 2=4", "more=15, 4=5", "four=5"]) assert.equal(typeof parseBands(bad), "string", bad);
});

test("dates are Indian dates", () => {
  assert.equal(istToISO("2026-01-01", "00:00"), "2025-12-31T18:30:00.000Z");
  assert.equal(addMonths("2026-12-01", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("amounts in words", () => {
  assert.match(rupeesInWords(125000), /one lakh twenty[- ]five thousand/i);
});
