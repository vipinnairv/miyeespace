import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY, isPlaceholder } from "@/lib/company";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  const c = COMPANY;
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      intro={
        <p>
          These terms explain the rules for using {c.product}. By signing in or using the service, you agree to them. If your
          organisation has signed a separate agreement or order form with {c.legalName}, that agreement comes first wherever
          the two differ.
        </p>
      }
      sections={[
        {
          id: "about",
          title: "The service and who it is for",
          body: (
            <p>
              {c.product} is an online service from <strong>{c.legalName}</strong> for incubators, co-working spaces and similar
              organisations to manage buildings, seats, meeting rooms, free credits, invoices and reports. Organisations
              subscribe; their admins then give access to their staff, startups and team members. Access is by invitation only.
            </p>
          ),
        },
        {
          id: "accounts",
          title: "Accounts and passwords",
          body: (
            <ul>
              <li>Use your own account only, and keep your password secret. Tell your admin or us at once if you think someone else has used it.</li>
              <li>You are responsible for what happens under your account.</li>
              <li>Organisation admins decide who gets access and what role they have, and must remove people who no longer need it.</li>
              <li>You must be at least 18 years old to use {c.product}.</li>
            </ul>
          ),
        },
        {
          id: "use",
          title: "Acceptable use",
          body: (
            <>
              <p>You agree not to:</p>
              <ul>
                <li>break any law, or use {c.product} to harm, harass or mislead anyone;</li>
                <li>try to get into another organisation&apos;s data, other accounts, or parts of the system you were not given;</li>
                <li>upload viruses or harmful code, or overload, probe or attack the service;</li>
                <li>copy, scrape, resell or reverse-engineer the software;</li>
                <li>enter false information, or other people&apos;s personal data without the right to do so.</li>
              </ul>
              <p>We may suspend an account that breaks these rules, and will tell the organisation&apos;s admin.</p>
            </>
          ),
        },
        {
          id: "bookings",
          title: "Bookings, credits and charges",
          body: (
            <ul>
              <li>Each organisation sets its own rooms, prices, free credits, approval rules and seat rent. {c.product} applies those settings.</li>
              <li>Questions about a booking, credit or charge should go to your organisation first. It decides refunds and adjustments for its own startups.</li>
              <li>A booking is confirmed only when {c.product} shows it as confirmed or approved.</li>
            </ul>
          ),
        },
        {
          id: "fees",
          title: "Subscription fees",
          body: (
            <ul>
              <li>Organisations pay the fees in their agreement or order form. Prices are in Indian rupees, and GST is added where it applies.</li>
              <li>Invoices are due within the period stated on them. If a payment is more than 30 days late, we may suspend access after giving written notice.</li>
              <li>Cancellations and refunds follow our <Link href="/refunds">Refund &amp; cancellation policy</Link>.</li>
            </ul>
          ),
        },
        {
          id: "data",
          title: "Your organisation's data",
          body: (
            <ul>
              <li>Data an organisation puts into {c.product} belongs to that organisation. We use it only to provide the service, as our <Link href="/privacy">Privacy Policy</Link> explains.</li>
              <li>For that data the organisation is the Data Fiduciary and we are its Data Processor under the DPDP Act, 2023.</li>
              <li>Organisations can download their bookings, invoices and reports in Excel at any time.</li>
              <li>When a subscription ends, we delete or return the organisation&apos;s data within 30 days, unless the law requires us to keep part of it.</li>
            </ul>
          ),
        },
        {
          id: "availability",
          title: "Availability and support",
          body: (
            <p>
              We work to keep {c.product} available and fast, and we back up data regularly. Short breaks can happen for
              maintenance or because of our hosting providers; we try to plan maintenance outside working hours. Any guaranteed
              uptime or response time applies only if it is written in your organisation&apos;s agreement.
            </p>
          ),
        },
        {
          id: "ip",
          title: "Our software",
          body: (
            <p>
              {c.product}, its design and its code belong to {c.legalName}. Your subscription gives your organisation the right to
              use it while the subscription lasts; it does not transfer ownership. If you send us ideas or feedback, we may use
              them to improve the service.
            </p>
          ),
        },
        {
          id: "confidential",
          title: "Confidentiality",
          body: (
            <p>
              We keep your organisation&apos;s information confidential and share it only as our Privacy Policy allows. Please keep
              any non-public information about {c.product} that we share with you confidential too.
            </p>
          ),
        },
        {
          id: "liability",
          title: "Limits of liability",
          body: (
            <ul>
              <li>{c.product} is provided with reasonable skill and care, but we cannot promise it will always be error-free.</li>
              <li>We are not liable for indirect losses, such as lost profits, lost business or lost opportunity.</li>
              <li>
                Our total liability for any claim is limited to the fees your organisation paid us in the 12 months before the
                claim. Nothing in these terms limits liability that cannot be limited under Indian law.
              </li>
            </ul>
          ),
        },
        {
          id: "ending",
          title: "Ending use of the service",
          body: (
            <p>
              Organisations can end their subscription as set out in their agreement and our refund policy. We may end or suspend
              access for serious or repeated breaches of these terms, or for non-payment, after notice where reasonable.
            </p>
          ),
        },
        {
          id: "changes",
          title: "Changes to these terms",
          body: (
            <p>
              We may update these terms. We will change the date at the top and, for important changes, email organisation
              admins in advance. Continuing to use {c.product} after a change means you accept it.
            </p>
          ),
        },
        {
          id: "law",
          title: "Governing law",
          body: (
            <p>
              These terms are governed by the laws of India, and the courts of <strong>{c.jurisdiction}</strong> have
              jurisdiction. We will always try to settle any disagreement by talking first.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact",
          body: (
            <p>
              {c.legalName}
              {!isPlaceholder(c.address) && `, ${c.address}`}. Email: <a href={`mailto:${c.email}`}>{c.email}</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
