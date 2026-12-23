/**
 * The company behind MiyeeSpace, as shown on the public and legal pages.
 * Empty values are hidden on the pages.
 */
export const COMPANY = {
  product: "MiyeeSpace",
  /** Brand name used as the business name on all pages. */
  legalName: "Miyee Tech Labs",
  website: "https://miyeespace.miyeetechlabs.com",
  /** Company website, linked from the About page. */
  companySite: "https://miyeetechlabs.com",
  /** Leave empty to hide. */
  address: "",
  city: "",
  email: "miyee.india@gmail.com",
  phone: "",
  /** Person who answers privacy questions and DPDP requests (Grievance Officer). */
  grievanceOfficer: {
    name: "Vipin Nair",
    email: "miyee.india@gmail.com",
  },
  /** Courts named in the Terms. */
  jurisdiction: "India",
  /** Founder note on the About page; set name to an empty string to hide it. */
  founder: {
    name: "Vipin Nair",
    role: "Founder · Finance, Tax & FinOps Advisor for Startups",
    bio: "Vipin has spent more than fifteen years in accounting, tax and compliance. He is an Enrolled GST Practitioner and Income Tax Practitioner who learned to write the software he wished he had. Through Miyee Tech Labs he builds practical tools for Indian businesses, and MiyeeSpace brings the same care to incubators: clear credits, correct invoices and reports you can trust.",
    linkedin: "https://www.linkedin.com/in/vipin-nair-22a789207/",
  },
  /** Date the legal pages were last changed. */
  legalUpdated: "23 December 2026",
} as const;

/** True for values that are empty or still show a [placeholder], which pages then hide. */
export const isPlaceholder = (v: string) => !v.trim() || /^\[.*\]$/.test(v);
