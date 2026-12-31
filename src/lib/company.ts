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
    role: "Maker of MiyeeSpace · Finance professional",
    bio:
      "Vipin works in finance, with more than fifteen years in accounting, tax and compliance. He is a salaried employee, " +
      "not a business owner, and builds MiyeeSpace in his own time while learning software development. The idea came from " +
      "seeing how incubators handle rooms, credits and invoices day to day. MiyeeSpace is his way of learning by building " +
      "something useful for the incubation community, and improving it from the feedback of the people who use it.",
    linkedin: "https://www.linkedin.com/in/vipin-nair-22a789207/",
  },
  /** Date the legal pages were last changed. */
  legalUpdated: "31 December 2026",
} as const;

/** True for values that are empty or still show a [placeholder], which pages then hide. */
export const isPlaceholder = (v: string) => !v.trim() || /^\[.*\]$/.test(v);
