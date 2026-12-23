import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Refund & cancellation policy" };

export default function RefundsPage() {
  const c = COMPANY;
  return (
    <LegalPage
      eyebrow="Legal"
      title="Refund & cancellation policy"
      intro={
        <p>
          This policy covers subscriptions to {c.product} paid to {c.legalName}. Meeting-room charges and seat rent that your
          incubator bills you are set by your incubator; see section 5. If your organisation&apos;s agreement says something
          different, the agreement applies.
        </p>
      }
      sections={[
        {
          id: "billing",
          title: "How subscriptions are billed",
          body: (
            <p>
              Subscriptions are billed in advance, monthly or yearly, as agreed. One-time setup fees (such as loading your
              startups, rooms and seat plans, and training your team) are billed when setup starts.
            </p>
          ),
        },
        {
          id: "cancel",
          title: "Cancelling",
          body: (
            <ul>
              <li>An organisation can cancel by emailing us at <a href={`mailto:${c.email}`}>{c.email}</a> with <strong>30 days&apos; notice</strong>.</li>
              <li>Access continues until the end of the period already paid for.</li>
              <li>Before access ends, admins can download bookings, invoices and reports in Excel. We then delete the data within 30 days.</li>
            </ul>
          ),
        },
        {
          id: "refunds",
          title: "Refunds",
          body: (
            <ul>
              <li><strong>Monthly plans:</strong> no refund for a month already started.</li>
              <li><strong>Yearly plans:</strong> if you cancel, we refund the full months left after the 30-day notice period.</li>
              <li><strong>Setup fees:</strong> not refundable once setup work has started.</li>
              <li>
                <strong>If we fail you:</strong> if {c.product} is unavailable for a long period through our fault, or we end the
                service without cause, we refund the unused part of any fees paid in advance.
              </li>
              <li><strong>Charged by mistake:</strong> duplicate or wrong charges are refunded in full.</li>
            </ul>
          ),
        },
        {
          id: "how",
          title: "How refunds are paid",
          body: (
            <p>
              Approved refunds are paid to the original bank account or payment method within <strong>7 to 10 working
              days</strong>, with a credit note for GST purposes.
            </p>
          ),
        },
        {
          id: "rooms",
          title: "Meeting rooms and seats at your incubator",
          body: (
            <p>
              Cancelling a booking in {c.product} gives back the credits as your incubator&apos;s rules allow. Refunds of
              meeting-room charges or seat rent are decided by your incubator, which issues those invoices. Please contact your
              incubator about them.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact",
          body: (
            <p>
              For billing questions, write to <a href={`mailto:${c.email}`}>{c.email}</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
