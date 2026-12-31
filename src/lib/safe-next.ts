/**
 * Where to go after signing in. Only paths on this site are allowed: browsers read
 * "//host", "/\\host" and "/<tab>/host" as another website, so the value is resolved
 * the way a browser would and refused if it leaves the site.
 */
export function safeNext(raw: unknown, fallback = "/dashboard"): string {
  if (typeof raw !== "string" || !raw.startsWith("/")) return fallback;
  const base = "https://site.invalid";
  try {
    const url = new URL(raw, base);
    if (url.origin !== base) return fallback;
    const path = url.pathname + url.search + url.hash;
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}
