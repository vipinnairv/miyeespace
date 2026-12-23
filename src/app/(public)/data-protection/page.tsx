import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { GrievanceContact, LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Data protection (DPDP Act)" };

export default function DataProtectionPage() {
  const c = COMPANY;
  return (
    <LegalPage
      eyebrow="Your data, your rights"
      title="Data protection under the DPDP Act"
      intro={
        <p>
          India&apos;s <strong>Digital Personal Data Protection Act, 2023</strong> gives every person rights over their
          personal data and places duties on the businesses that use it. The <strong>DPDP Rules, 2025</strong> were notified
          in November 2025 and come into force in phases, with most duties applying from <strong>13 May 2027</strong>. We
          already follow them. This page explains, in plain words, what the law means for you and how to use your rights
          with {c.product}.
        </p>
      }
      sections={[
        {
          id: "terms",
          title: "Key words, explained",
          body: (
            <table>
              <tbody>
                <tr><th>Data Principal</th><td>You: the person the personal data is about.</td></tr>
                <tr><th>Data Fiduciary</th><td>The organisation that decides why and how your data is used. For data your incubator enters, that is your incubator.</td></tr>
                <tr><th>Data Processor</th><td>A business that handles data for a Data Fiduciary. {c.legalName} is the Data Processor for incubators using {c.product}.</td></tr>
                <tr><th>Consent Manager</th><td>A registered platform through which you can give, manage and withdraw consent.</td></tr>
                <tr><th>Data Protection Board of India</th><td>The government body that hears complaints and can impose penalties under the Act.</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "who",
          title: "Who answers your request",
          body: (
            <ul>
              <li>
                <strong>If your incubator or workspace added you</strong> (as a founder, team member or staff), your incubator is
                the Data Fiduciary. Contact them first. You may also write to us; we will pass your request to them and help them
                answer it on time.
              </li>
              <li>
                <strong>If you sent us an enquiry or we set up your administrator account</strong>, we are the Data Fiduciary and
                will answer you directly.
              </li>
            </ul>
          ),
        },
        {
          id: "rights",
          title: "Your rights",
          body: (
            <table>
              <thead>
                <tr><th>Right</th><th>What it means</th><th>Section of the Act</th></tr>
              </thead>
              <tbody>
                <tr><td>Withdraw consent</td><td>Where you gave consent, you can take it back at any time, as easily as you gave it. Withdrawal does not undo use that happened before.</td><td>6(4)</td></tr>
                <tr><td>Know what we hold</td><td>Ask for a summary of your personal data, how it is used, and who it has been shared with.</td><td>11</td></tr>
                <tr><td>Correct and update</td><td>Ask for wrong or incomplete data to be corrected, completed or updated.</td><td>12</td></tr>
                <tr><td>Erase</td><td>Ask for data to be deleted when it is no longer needed, unless the law requires us to keep it (for example, tax records on invoices).</td><td>12</td></tr>
                <tr><td>Grievance redressal</td><td>Raise a complaint with our Grievance Officer and get a reply.</td><td>13</td></tr>
                <tr><td>Nominate</td><td>Name a person to use these rights for you if you die or become unable to act.</td><td>14</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "how",
          title: "How to make a request",
          body: (
            <ol>
              <li>
                <strong>Quick changes yourself:</strong> sign in and open <strong>My account</strong> to change your password.
                Your organisation&apos;s admin can correct your name, phone or role.
              </li>
              <li>
                <strong>Everything else:</strong> email our Grievance Officer (details below) from the email address registered in{" "}
                {c.product}. Say which right you want to use and, if you can, which organisation you belong to.
              </li>
              <li>
                <strong>We check it is you:</strong> we may ask a simple question to confirm your identity, so nobody else can get
                your data.
              </li>
              <li>
                <strong>We reply within 30 days</strong> and tell you what we did, or why we could not do it (for example, records
                we must keep by law).
              </li>
            </ol>
            
          ),
        },
        {
          id: "board",
          title: "If you are not satisfied",
          body: (
            <p>
              If our answer does not resolve your complaint, you can complain to the{" "}
              <strong>Data Protection Board of India</strong>. Under the Act, you should first use our grievance process before
              going to the Board.
            </p>
          ),
        },
        {
          id: "duties",
          title: "Your duties under the Act",
          body: (
            <>
              <p>Section 15 of the Act also asks Data Principals to:</p>
              <ul>
                <li>give true information and not pretend to be someone else;</li>
                <li>not hide important information when sharing data for an official document or service;</li>
                <li>not make false or frivolous complaints.</li>
              </ul>
            </>
          ),
        },
        {
          id: "safeguards",
          title: "What we do to protect your data",
          body: (
            <table>
              <thead>
                <tr><th>DPDP duty</th><th>How {c.product} meets it</th></tr>
              </thead>
              <tbody>
                <tr><td>Clear notice</td><td>Forms that collect personal data say what it is for and link to our Privacy Policy.</td></tr>
                <tr><td>Use only for the stated purpose</td><td>Data is used only to run bookings, seats, credits, invoices and reports. No advertising or selling.</td></tr>
                <tr><td>Only the data needed</td><td>We ask for the minimum: name, email, phone, role, and billing details for invoices.</td></tr>
                <tr><td>Accuracy</td><td>Admins and users can correct details at any time.</td></tr>
                <tr><td>Reasonable security safeguards</td><td>Encryption in transit and at rest, database-enforced separation between organisations, hashed passwords, limited staff access.</td></tr>
                <tr><td>Breach intimation</td><td>We tell the affected organisation without delay and help it inform the Board and affected people as the Rules require.</td></tr>
                <tr><td>Erasure when no longer needed</td><td>Organisation data is deleted or returned within 30 days of the contract ending.</td></tr>
                <tr><td>Data in India</td><td>Stored in Mumbai, India.</td></tr>
                <tr><td>Children&apos;s data</td><td>Not meant for under-18s. Organisations need verifiable parental consent to add one.</td></tr>
                <tr><td>Grievance redressal</td><td>A named Grievance Officer, with replies within 30 days.</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "orgs",
          title: "For incubators: your duties as Data Fiduciary",
          body: (
            <>
              <p>When you use {c.product} for your startups and team, you are the Data Fiduciary. In practice:</p>
              <ul>
                <li>Tell your startups and members that you use {c.product} to manage bookings, seats and invoices, and link to this page.</li>
                <li>Add only people who need access, and remove them when they leave.</li>
                <li>Keep billing details accurate, and do not put sensitive notes (health, religion, finances) into free-text fields.</li>
                <li>Pass requests you receive about personal data to us when you need our help. We will help you reply on time.</li>
              </ul>
              <p>
                Our <Link href="/terms">Terms of Service</Link> and your agreement with {c.legalName} set out how we process data for you.
              </p>
            </>
          ),
        },
        {
          id: "contact",
          title: "Grievance Officer",
          body: <GrievanceContact />,
        },
      ]}
    />
  );
}
