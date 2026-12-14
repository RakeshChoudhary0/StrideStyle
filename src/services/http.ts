/**
 * Shared HTTP client for the StrideStyle REST API.
 *
 * Every real endpoint in api.ts goes through `request()` so cookie handling,
 * CSRF headers, error parsing and date revival live in exactly one place.
 * Endpoints still backed by the mock store do not use this module yet; the
 * migration is intentionally module by module.
 */

import { isPublicRoute, LOGIN_ROUTE } from "@/lib/routes";

export const BASE_URL = "/api/v1";

/** Matches server/src/plugins/csrf.ts. State-changing requests must carry it. */
const CSRF_HEADER = "X-Requested-By";
const CSRF_HEADER_VALUE = "stride-admin";

/** The server timestamps these fields; callers expect Date instances. */
const DATE_FIELDS = new Set([
  "createdAt",
  "updatedAt",
  "verifiedTime",
  "lastOrderDate",
  "validFrom",
  "validUntil",
]);

/** Accepts both `YYYY-MM-DD` and full `YYYY-MM-DDTHH:mm:ss...` ISO values. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export type QueryValue = string | number | boolean | null | undefined;

/**
 * Serialises params, dropping `undefined` and the list filters' `"all"` sentinel
 * so the API sees an absent filter rather than a literal "all" value.
 */
export function buildQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "all") continue;
    search.set(key, String(value));
  }

  const query = search.toString();
  return query ? `?${query}` : "";
}

function reviveValue(value: unknown, key?: string): unknown {
  if (typeof value === "string") {
    if (key && DATE_FIELDS.has(key) && ISO_DATE.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date;
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => reviveValue(item));
  }

  if (value instanceof Date) {
    return value;
  }

  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      result[childKey] = reviveValue(childValue, childKey);
    }
    return result;
  }

  return value;
}

/**
 * Converts ISO-8601 strings for the known timestamp fields into Date objects.
 * The mock store returned real Dates, so pages already call `.getTime()` on
 * `createdAt`, `lastOrderDate`, `validFrom`, etc. Reviving centrally keeps
 * those pages working while their modules still speak to the mock.
 */
export function reviveDates<T>(value: T): T {
  return reviveValue(value) as T;
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Registered by useAppStore so http.ts can clear auth without importing the
 * store (which would create a cycle through api.ts).
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

/**
 * Handles a 401. Clearing local auth always happens; navigating is opt-in via
 * `skipRedirect` and never happens on a public route — being signed out there
 * is the expected state, not an expired session.
 */
function handleUnauthorized(path: string, skipRedirect: boolean): void {
  // A failed login is a credentials problem, not an expired session.
  if (path === "/auth/login") return;

  try {
    unauthorizedHandler?.();
  } catch {
    // Clearing local state must never mask the original API error.
  }

  if (skipRedirect) return;
  if (typeof window === "undefined") return;
  if (isPublicRoute(window.location.pathname)) return;

  window.location.assign(LOGIN_ROUTE);
}

async function readError(response: Response): Promise<{ code: string; message: string }> {
  try {
    const payload = (await response.json()) as {
      error?: { code?: string; message?: string };
    };
    if (payload?.error?.message) {
      return {
        code: payload.error.code ?? `HTTP_${response.status}`,
        message: payload.error.message,
      };
    }
  } catch {
    // Non-JSON body (proxy error, gateway timeout, ...). Fall through.
  }

  return {
    code: `HTTP_${response.status}`,
    message: `Request failed with status ${response.status}.`,
  };
}

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  /**
   * Set for requests where a 401 is a normal answer rather than an expired
   * session (e.g. the boot-time GET /auth/me probe). Local auth is still
   * cleared, but the browser is not sent to /login.
   */
  skipUnauthorizedRedirect?: boolean;
}

/**
 * Sends a JSON request and returns the parsed body. Throws ApiError with the
 * server's message so existing `toast(error.message)` call sites keep working.
 */
export async function request<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const method = options.method ?? "GET";
  const query = options.query ? buildQueryString(options.query) : "";
  const headers: Record<string, string> = { Accept: "application/json" };

  if (method !== "GET") {
    headers[CSRF_HEADER] = CSRF_HEADER_VALUE;
  }

  const init: RequestInit = {
    method,
    credentials: "include",
    headers,
    signal: options.signal,
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(options.body);
  }

  const response = await fetch(`${BASE_URL}${path}${query}`, init);

  if (!response.ok) {
    const error = await readError(response);
    if (response.status === 401) {
      handleUnauthorized(path, options.skipUnauthorizedRedirect === true);
    }
    throw new ApiError(error.message, error.code, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  return reviveDates(JSON.parse(text) as T);
}
