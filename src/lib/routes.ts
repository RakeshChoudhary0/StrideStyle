/**
 * Routes that must render without a session.
 *
 * This is the single source of truth shared by the router (src/App.tsx) and the
 * global 401 handler (src/services/http.ts). Keeping one list means a page the
 * router treats as public can never be bounced to /login by a failed auth
 * probe, and vice versa.
 */
export const PUBLIC_ROUTES = ["/login", "/reset-password"] as const;

export type PublicRoute = (typeof PUBLIC_ROUTES)[number];

/** Where unauthenticated visitors are sent. Always one of PUBLIC_ROUTES. */
export const LOGIN_ROUTE = PUBLIC_ROUTES[0];

/**
 * Drops any query string, hash or trailing slash so "/reset-password/?token=x"
 * still matches "/reset-password". Callers may pass `location.pathname` (which
 * already excludes the query) or a raw URL path.
 */
function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split("?")[0] ?? "";
  const withoutHash = withoutQuery.split("#")[0] ?? "";
  const trimmed = withoutHash.replace(/\/+$/, "");
  return trimmed || "/";
}

export function isPublicRoute(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return (PUBLIC_ROUTES as readonly string[]).includes(normalized);
}
