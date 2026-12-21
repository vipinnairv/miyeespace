import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "IIMA Ventures Spaces", template: "%s · IIMA Ventures Spaces" },
  description: "Workspace booking and incubation credits for IIMA Ventures (CIIE Initiatives) startups.",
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
