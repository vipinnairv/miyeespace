import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { describeChanges } from "@/lib/activity";
import { bookingReviewedEmail, enquiryEmail, renderEmail } from "@/lib/email-content";
import { readXlsx } from "@/lib/xlsx-read";
import { buildWorkbook, buildXlsx } from "@/lib/xlsx";

test("an exported workbook reads back the same", async () => {
  const rows = await readXlsx(buildXlsx("June / July", ["Name", "Amount"], [["A & B <Ltd>", 1234.5], ["=1+1", null]]));
  assert.deepEqual(rows[0], ["Name", "Amount"]);
  assert.equal(rows[1]![0], "A & B <Ltd>");
  assert.equal(Number(rows[1]![1]), 1234.5);
  assert.equal(rows[2]![0], "=1+1");
});

test("text that looks like a formula stays text", () => {
  const xml = strFromU8(unzipSync(buildXlsx("S", ["H"], [["=cmd()"]]))["xl/worksheets/sheet1.xml"]!);
  assert.ok(!xml.includes("<f>") && xml.includes("inlineStr"));
});

test("a workbook lists every sheet", () => {
  const files = unzipSync(buildWorkbook([{ name: "one", header: ["a"], rows: [] }, { name: "two", header: ["b"], rows: [[1]] }]));
  assert.match(strFromU8(files["xl/workbook.xml"]!), /name="one".*name="two"/);
  assert.ok(files["xl/worksheets/sheet2.xml"]);
  assert.match(strFromU8(files["[Content_Types].xml"]!), /sheet2\.xml/);
  assert.match(strFromU8(files["xl/_rels/workbook.xml.rels"]!), /rId3"[^>]*styles/);
});

const enquiry = { orgName: "Hub\r\nBcc: x@evil.example", orgType: "INCUBATOR", city: null, contactName: "<img src=x>", designation: null,
  email: "a@example.com", phone: "1", startupsCount: 0, message: '"><script>alert(1)</script>' };

test("emails can't be used to inject headers or HTML", () => {
  const mail = renderEmail(enquiryEmail(enquiry, "https://site.example"));
  assert.ok(!/[\r\n]/.test(mail.subject));
  assert.ok(!mail.html.includes("<script") && !mail.html.includes("<img"));
  assert.ok(!mail.html.includes("City")); // blank details are left out
  assert.match(mail.html, /Startups<\/td><td[^>]*>0</); // zero is not blank
});

test("a booking decision says what was decided, in Indian time", () => {
  const b = { name: "Asha", room: "Board Room", startsAt: "2026-06-01T04:30:00Z", endsAt: "2026-06-01T05:30:00Z", purpose: "Review", note: "Use lift B" };
  const yes = renderEmail(bookingReviewedEmail({ ...b, approved: true }, "https://site.example"));
  const no = renderEmail(bookingReviewedEmail({ ...b, approved: false }, "https://site.example"));
  assert.equal(yes.subject, "Booking approved: Board Room");
  assert.equal(no.subject, "Booking not approved: Board Room");
  assert.match(yes.text, /10:00/);
  assert.match(no.text, /Note: Use lift B/);
});

test("activity entries read as plain sentences", () => {
  assert.deepEqual(describeChanges({ monthly_rent: [100, 200], pan: [null, null], is_active: [true, false], status: ["DRAFT", "ISSUED"], due_date: [null, "2026-06-05"] }),
    ["Monthly rent: 100 → 200", "PAN changed", "Active: yes → no", "Status: Draft → Issued", "Due date: blank → 05-06-2026"]);
  assert.deepEqual(describeChanges(null), []);
});
