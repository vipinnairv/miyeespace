import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  // Absolute base for the share image and icons in link previews.
  metadataBase: new URL("https://miyeespace.miyeetechlabs.com"),
  title: { default: "MiyeeSpace", template: "%s · MiyeeSpace" },
  description: "Free software for incubators and co-working spaces: room bookings, seats and floor maps, startup credits, GST invoices and reports.",
  openGraph: { siteName: "MiyeeSpace", type: "website", title: "MiyeeSpace", description: "Run your incubator's spaces without spreadsheets." },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
