import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { GrievanceContact, LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  const c = COMPANY;
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro={
        <>
          <p>
            <strong>In short:</strong> we collect only what is needed to run room booking, seats, credits and invoices for
            your incubator or workspace. Your data is stored in India (Mumbai), it is never sold, and you can ask us to
            see, correct or delete it. This policy follows India&apos;s{" "}
            <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong> and the DPDP Rules, 2025.
          </p>
        </>
      }
      sections={[
        {
          id: "who",
          title: "Who we are and our role",
          body: (
            <>
              <p>
                {c.product} is {c.nature}, run by <strong>{c.operator}</strong> as an individual (&quot;we&quot;, &quot;us&quot;).
                Incubators, co-working spaces and similar organisations (&quot;organisations&quot;) use it to manage their
                buildings, seats, meeting rooms, startups and invoices.
              </p>
              <p>Under the DPDP Act our role depends on whose data it is:</p>
              <ul>
                <li>
                  <strong>Data that an organisation puts into {c.product}</strong> (its startups, founders, team members,
                  bookings, seat allotments and invoices): the organisation is the <strong>Data Fiduciary</strong>. It decides
                  why and how the data is used. We are its <strong>Data Processor</strong> and handle the data only on its
                  instructions and under our contract with it.
                </li>
                <li>
                  <strong>Our own data</strong> (enquiries sent through our website, the accounts of organisation
                  administrators we set up, and website security logs): we are the <strong>Data Fiduciary</strong>.
                </li>
              </ul>
              <p>
                If your incubator added you to {c.product}, please contact your incubator first about your data. You can also
                write to us and we will pass your request on and help them answer it.
              </p>
            </>
          ),
        },
        {
          id: "collect",
          title: "What personal data we collect",
          body: (
            <table>
              <thead>
                <tr><th>Type</th><th>Examples</th><th>Where it comes from</th></tr>
              </thead>
              <tbody>
                <tr><td>Account details</td><td>Name, email, phone, role, organisation and startup</td><td>Your organisation, or you</td></tr>
                <tr><td>Booking details</td><td>Room, date and time, purpose, names of guests or outside parties</td><td>You, when you book</td></tr>
                <tr><td>Billing details of startups</td><td>Legal name, tenant code, billing address, GSTIN, billing email</td><td>Your organisation</td></tr>
                <tr><td>Seat and contract details</td><td>Seat plans, allotment dates, contract start and end</td><td>Your organisation</td></tr>
                <tr><td>Enquiry details</td><td>Name, designation, work email, phone, organisation details, message</td><td>You, through our enquiry form</td></tr>
                <tr><td>Images</td><td>Organisation logos and room photos</td><td>Organisation administrators</td></tr>
                <tr><td>Technical data</td><td>Sign-in cookie, IP address, browser type, time of requests</td><td>Your browser, automatically</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "dont",
          title: "What we do not collect",
          body: (
            <ul>
              <li>We do not take card, UPI or bank payments inside {c.product}, so we never see payment details.</li>
              <li>We do not use advertising or tracking cookies, and we do not build profiles for marketing.</li>
              <li>We do not knowingly collect data about children (people under 18). See section 10.</li>
            </ul>
          ),
        },
        {
          id: "why",
          title: "Why we use it",
          body: (
            <>
              <ul>
                <li>To create your account and let you sign in securely.</li>
                <li>To book rooms, apply free credits, work out charges, and prepare invoices and reports for your organisation.</li>
                <li>To send service emails, such as sign-in links, password resets and booking updates.</li>
                <li>To reply to enquiries and set up new organisations.</li>
                <li>To keep the service secure, prevent misuse and fix problems.</li>
                <li>To meet our duties under Indian law, such as tax and accounting records.</li>
              </ul>
              <p>
                We use personal data only for these purposes. Where the DPDP Act needs <strong>consent</strong> (for example,
                when you send us an enquiry), we ask for it clearly and you can withdraw it at any time. Other uses rely on the
                &quot;legitimate uses&quot; allowed by section 7 of the Act, such as following the law.
              </p>
            </>
          ),
        },
        {
          id: "share",
          title: "Who we share it with",
          body: (
            <>
              <p>We never sell personal data. We share it only with:</p>
              <ul>
                <li><strong>People in your own organisation</strong> who need it, according to their role (for example, admins see all bookings; founders see their own startup).</li>
                <li>
                  <strong>Our service providers</strong>, who process data for us under contract:
                  <ul>
                    <li><strong>Supabase</strong>: database, sign-in and file storage, hosted in Mumbai, India, on Amazon Web Services.</li>
                    <li><strong>Cloudflare</strong>: delivers the website quickly and protects it from attacks. It passes requests through but does not keep our database.</li>
                    <li><strong>Email delivery provider</strong>: sends sign-in, password and service emails.</li>
                  </ul>
                </li>
                <li><strong>Government or courts</strong>, only when Indian law requires it.</li>
              </ul>
            </>
          ),
        },
        {
          id: "where",
          title: "Where your data is stored",
          body: (
            <p>
              All {c.product} data (accounts, bookings, invoices and images) is stored in <strong>India, in Mumbai</strong>.
              Delivering web pages and emails can involve servers outside India for a moment. Any such transfer follows section
              16 of the DPDP Act and is never to a country the Government of India has restricted.
            </p>
          ),
        },
        {
          id: "keep",
          title: "How long we keep it",
          body: (
            <ul>
              <li><strong>Accounts:</strong> while the account is active. When an organisation removes a person, their access ends at once.</li>
              <li><strong>Organisation data:</strong> while the organisation uses {c.product}. When its contract ends, we delete or return the data within 30 days, unless it asks us otherwise.</li>
              <li><strong>Invoices and billing records:</strong> as long as Indian tax and accounting laws require.</li>
              <li><strong>Enquiries:</strong> up to 2 years if no account is opened, then deleted.</li>
              <li><strong>Backups:</strong> deleted data leaves our backups in their normal cycle, within 30 days.</li>
            </ul>
          ),
        },
        {
          id: "security",
          title: "How we keep it safe",
          body: (
            <ul>
              <li>All traffic is encrypted (HTTPS), and stored data is encrypted on the servers.</li>
              <li>The database itself keeps each organisation&apos;s data separate, so one organisation can never see another&apos;s.</li>
              <li>Passwords are stored only in hashed (scrambled) form. We cannot read them.</li>
              <li>Only a small number of our people can reach production systems, and only when needed.</li>
              <li>
                If a personal data breach happens, we will tell the affected organisation without delay, and inform the Data
                Protection Board of India and affected people as the DPDP Act and Rules require.
              </li>
            </ul>
          ),
        },
        {
          id: "rights",
          title: "Your rights",
          body: (
            <p>
              Under the DPDP Act you can ask for a summary of your data, ask us to correct, complete, update or erase it,
              withdraw consent, nominate someone to act for you, and raise a complaint. Our{" "}
              <Link href="/data-protection">Data protection (DPDP) page</Link> explains each right and how to use it.
            </p>
          ),
        },
        {
          id: "children",
          title: "Children",
          body: (
            <p>
              {c.product} is meant for adults at work. Under the DPDP Act a child is anyone under 18. Organisations must not add
              a person under 18 without verifiable consent from their parent or lawful guardian. If you think a child&apos;s data
              is in {c.product} without that consent, tell us and we will delete it.
            </p>
          ),
        },
        {
          id: "cookies",
          title: "Cookies",
          body: (
            <p>
              We use only the cookies needed to keep you signed in and keep the site secure. See our{" "}
              <Link href="/cookies">Cookie Policy</Link>.
            </p>
          ),
        },
        {
          id: "changes",
          title: "Changes to this policy",
          body: (
            <p>
              If we change this policy, we will update the date at the top. For important changes, we will also tell
              organisation administrators by email before the change takes effect.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact and Grievance Officer",
          body: (
            <>
              <p>
                For any question, request or complaint about personal data, write to our Grievance Officer. We will reply
                within <strong>30 days</strong>.
              </p>
              <GrievanceContact />
            </>
          ),
        },
      ]}
    />
  );
}
