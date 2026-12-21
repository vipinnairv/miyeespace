/** Bare layout for printable documents: no sidebar or top bar. */
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-neutral-100 py-8 print:bg-white print:py-0">{children}</div>;
}
