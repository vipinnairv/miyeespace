import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="brand-gradient bg-clip-text text-6xl font-bold text-transparent">404</p>
        <h1 className="text-xl font-bold">We couldn&apos;t find that page</h1>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/dashboard">Go to dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Home page</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
