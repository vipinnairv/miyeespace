import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Kept as middleware.ts (edge runtime) rather than Next 16's proxy.ts (Node runtime):
// the Cloudflare adapter (OpenNext) fully supports edge middleware, while Node
// middleware there is experimental. This is the gate that keeps signed-out users out.
export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|icons/|brand/|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
