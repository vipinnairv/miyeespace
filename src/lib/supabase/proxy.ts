import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";

// Sign-in pages, the auth callback, organisation login/join pages (/o/<slug>) and the enquiry form.
const PUBLIC_PATHS = ["/login", "/auth", "/o", "/request-access", "/about", "/privacy", "/terms", "/data-protection", "/cookies", "/refunds", "/demo"];
/** Request header the middleware sets: "1" when the visitor has a valid session. */
export const SIGNED_IN_HEADER = "x-miyeespace-signed-in";
const isOrgLogin = (path: string) => /^\/o\/[^/]+\/?$/.test(path);

/** Refreshes the Supabase session cookie and keeps signed-out users on /login. */
export async function updateSession(request: NextRequest) {
  request.headers.delete(SIGNED_IN_HEADER);
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;
  const isPublic = path === "/" || PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  // Signed-in users skip /login, unless they were sent there with an error
  // (no profile, deactivated): bouncing them back would loop. The home page stays
  // open to them, so its links (Features, for example) work after trying the demo.
  if (signedIn && (path === "/login" || isOrgLogin(path)) && !request.nextUrl.searchParams.has("error")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // Tell the page whether the session is valid, so the public header offers
  // "Open dashboard" only when it will work (a cookie can outlive its session,
  // for example after the daily demo rebuild).
  const headers = new Headers(request.headers);
  headers.set(SIGNED_IN_HEADER, signedIn ? "1" : "0");
  const next = NextResponse.next({ request: { headers } });
  response.cookies.getAll().forEach((c) => next.cookies.set(c));
  return next;
}
