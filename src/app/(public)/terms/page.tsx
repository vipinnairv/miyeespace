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
          These terms explain the rules for using {c.product}. By signing in or using the service, you agree to them.
          {c.product} is {c.nature}, maintained by {c.operator} as an individual. There is no company behind it, and it is
          not run for profit.
        </p>
      }
      sections={[
        {
          id: "about",
          title: "The service and who it is for",
          body: (
            <p>
              {c.product} is free software for incubators, co-working spaces and similar organisations to manage buildings,
              seats, meeting rooms, free credits, invoices and reports. It is maintained by <strong>{c.operator}</strong>, an
              individual, in his own time. An organisation&apos;s admins give access to their staff, startups and team members.
              Access is by invitation only.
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
          title: "Free licence and costs",
          body: (
            <ul>
              <li>{c.product} is offered under a free licence. There is no licence fee, subscription or per-user charge.</li>
              <li>
                The only cost is for database storage and secure sign-in, which are provided by outside services. If an
                organisation&apos;s usage goes beyond their free allowance, that cost is shared at actual cost, with no margin and
                no profit, and only after it has been agreed with the organisation.
              </li>
              <li>
                Anyone who likes {c.product} may support it voluntarily. {c.product} is not a company, trust or registered NGO, so
                contributions are not tax-deductible and no tax receipt is issued. See the{" "}
                <Link href="/refunds">Contributions &amp; cost-sharing policy</Link>.
              </li>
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
              <li>When an organisation stops using {c.product}, we delete or return its data within 30 days, unless the law requires us to keep part of it.</li>
            </ul>
          ),
        },
        {
          id: "availability",
          title: "Availability and support",
          body: (
            <p>
              We work to keep {c.product} available and fast, and our database provider backs up data regularly. Short breaks can
              happen for maintenance or because of our hosting providers; we try to plan maintenance outside working hours.
              Because {c.product} is a free, spare-time project, there is no guaranteed uptime or response time. Support is given
              on a best-effort basis.
            </p>
          ),
        },
        {
          id: "ip",
          title: "Our software",
          body: (
            <p>
              {c.product}, its design and its code are made by {c.operator}. The free licence gives your organisation the right to
              use it; it does not transfer ownership. If you send ideas or feedback, they may be used to improve the service.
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
              <li>{c.product} is free software provided &quot;as is&quot;, with reasonable skill and care, but it may contain errors. Please check important figures, such as invoices, before you rely on them.</li>
              <li>We are not liable for indirect losses, such as lost profits, lost business or lost opportunity.</li>
              <li>
                Our total liability for any claim is limited to the cost-sharing amounts, if any, your organisation paid in the
                12 months before the claim. Nothing in these terms limits liability that cannot be limited under Indian law.
              </li>
            </ul>
          ),
        },
        {
          id: "ending",
          title: "Ending use of the service",
          body: (
            <p>
              Organisations can stop using {c.product} at any time and ask for their data to be returned or deleted. We may end or
              suspend access for serious or repeated breaches of these terms, after notice where reasonable. If {c.product} ever
              has to close, organisations will be told in advance and given time to download their data.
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
              {c.operator}, maintainer of {c.product}
              {!isPlaceholder(c.address) && `, ${c.address}`}. Email: <a href={`mailto:${c.email}`}>{c.email}</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
