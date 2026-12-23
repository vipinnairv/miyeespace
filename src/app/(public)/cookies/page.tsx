import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Cookie Policy" };

export default function CookiesPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Cookie Policy"
      intro={
        <p>
          <strong>In short:</strong> {COMPANY.product} uses only the cookies it needs to keep you signed in and keep the site
          safe. There are no advertising or tracking cookies, so there is nothing to switch off.
        </p>
      }
      sections={[
        {
          id: "what",
          title: "What cookies are",
          body: (
            <p>
              Cookies are small text files a website saves in your browser. They let the site remember you between pages, for
              example that you are signed in.
            </p>
          ),
        },
        {
          id: "list",
          title: "Cookies we use",
          body: (
            <table>
              <thead>
                <tr><th>Cookie</th><th>Set by</th><th>Why</th><th>How long</th></tr>
              </thead>
              <tbody>
                <tr><td>Names starting with <code>sb-</code></td><td>{COMPANY.product} (Supabase sign-in)</td><td>Keeps you signed in securely</td><td>Until you sign out (at most 400 days)</td></tr>
                <tr><td><code>__cf_bm</code> and similar</td><td>Cloudflare</td><td>Tells real visitors from harmful bots, to protect the site</td><td>Up to 30 minutes</td></tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "none",
          title: "What we do not use",
          body: (
            <p>
              We do not use analytics, advertising, social media or other tracking cookies, and we do not let third parties
              track you on {COMPANY.product}.
            </p>
          ),
        },
        {
          id: "control",
          title: "Controlling cookies",
          body: (
            <p>
              You can delete or block cookies in your browser settings. If you block the sign-in cookie, you will not be able to
              sign in. Because we use only essential cookies, we do not show a cookie banner.
            </p>
          ),
        },
        {
          id: "more",
          title: "More information",
          body: (
            <p>
              See our <Link href="/privacy">Privacy Policy</Link> and <Link href="/data-protection">Data protection</Link> page.
            </p>
          ),
        },
      ]}
    />
  );
}
