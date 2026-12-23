/**
 * The company behind MiyeeSpace, as shown on the public and legal pages.
 * Anything in [square brackets] still needs the real value before going live.
 */
export const COMPANY = {
  product: "MiyeeSpace",
  /** Registered or trading name, as on your GST / company registration. */
  legalName: "Miyee Tech Labs",
  website: "https://miyeespace.miyeetechlabs.com",
  /** Registered office, shown on Terms, Privacy and Contact. */
  address: "[Registered office address]",
  city: "[City]",
  email: "[contact email]",
  phone: "[phone number]",
  /** Person who answers privacy questions and DPDP requests (Grievance Officer). */
  grievanceOfficer: {
    name: "[Grievance Officer name]",
    email: "[privacy email]",
  },
  /** Courts named in the Terms. */
  jurisdiction: "[City], India",
  /** Optional founder note on the About page; set name to an empty string to hide it. */
  founder: {
    name: "[Your name]",
    role: "Founder",
    bio: "[A few lines about you: your background, why you built MiyeeSpace, and what you care about.]",
  },
  /** Date the legal pages were last changed. */
  legalUpdated: "23 December 2026",
} as const;

/** True for values still showing a [placeholder]. */
export const isPlaceholder = (v: string) => /^\[.*\]$/.test(v);
