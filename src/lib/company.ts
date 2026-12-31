/**
 * Who runs MiyeeSpace, as shown on the public and legal pages.
 * MiyeeSpace is a personal, non-commercial project: there is no company behind it.
 * Empty values are hidden on the pages.
 */
export const COMPANY = {
  product: "MiyeeSpace",
  /** How the operator is named on the legal pages. */
  operator: "Vipin Nair",
  /** One line describing what kind of project this is, used in footers and legal pages. */
  nature: "a free, non-commercial community project",
  website: "https://miyeespace.miyeetechlabs.com",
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
  /** Maker note on the About page; set name to an empty string to hide it. */
  maker: {
    name: "Vipin Nair",
    role: "Builder of MiyeeSpace",
    /** Shown in brackets after the name; leave empty to hide. */
    affiliation: "CIIE / IIMA Ventures",
    bio: "Tech enthusiast and project manager bridging AI with FinTech. Experienced in managing cloud infrastructure, digital projects and enterprise ventures, with more than fifteen years in finance, accounting, tax and compliance.",
    linkedin: "https://www.linkedin.com/in/vipin-nair-22a789207/",
  },
  /** Date the legal pages were last changed. */
  legalUpdated: "31 December 2026",
} as const;

/** True for values that are empty or still show a [placeholder], which pages then hide. */
export const isPlaceholder = (v: string) => !v.trim() || /^\[.*\]$/.test(v);
