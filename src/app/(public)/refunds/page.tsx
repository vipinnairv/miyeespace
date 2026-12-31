import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Cost-sharing" };

export default function RefundsPage() {
  const c = COMPANY;
  return (
    <LegalPage
      eyebrow="Legal"
      title="Cost-sharing"
      intro={
        <p>
          {c.product} is free to use under a free licence, so there are no subscriptions to cancel or refund. This page explains
          the only cost that can be involved: sharing the actual cost of database storage and sign-in. Meeting-room charges and seat rent are set and billed by your incubator; see section 3.
        </p>
      }
      sections={[
        {
          id: "free",
          title: "No licence fee",
          body: (
            <p>
              There is no licence fee, subscription, setup fee or per-user charge for {c.product}. You can stop using it at any
              time, with nothing to cancel.
            </p>
          ),
        },
        {
          id: "cost",
          title: "Cost-sharing for storage and sign-in",
          body: (
            <ul>
              <li>
                {c.product} stores data with a database provider and uses a secure sign-in service. Small organisations usually
                fit within those providers&apos; free allowance.
              </li>
              <li>
                If an organisation&apos;s usage goes beyond the free allowance, the extra cost is shared <strong>at actual cost,
                with no margin and no profit</strong>. The provider&apos;s bill is shown, and nothing is added to it.
              </li>
              <li>Cost-sharing is always agreed with the organisation in advance. Nothing is charged without that agreement.</li>
              <li>
                If an organisation stops using {c.product}, any amount paid in advance for a period not yet used is returned, after
                the provider&apos;s own charges for that period.
              </li>
            </ul>
          ),
        },
        {
          id: "incubator",
          title: "Charges from your incubator",
          body: (
            <p>
              Meeting-room charges, extra credits and seat rent on your invoices are decided and billed by your incubator, not by{" "}
              {c.product}. Please contact your incubator about those charges and any refunds.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact",
          body: (
            <p>
              Questions about cost-sharing: <a href={`mailto:${c.email}`}>{c.email}</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
