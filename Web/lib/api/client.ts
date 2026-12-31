export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
export const API_PREFIX = "/api/v1";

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

export function buildQuery(params: Record<string, QueryValue> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      value === "all"
    )
      continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  token?: string | null;
  signal?: AbortSignal;
}

async function parseError(
  response: Response,
): Promise<{ code: string; message: string; details?: unknown }> {
  try {
    const payload = (await response.json()) as {
      error?: { code?: string; message?: string; details?: unknown };
    };
    if (payload?.error?.message) {
      return {
        code: payload.error.code ?? `HTTP_${response.status}`,
        message: payload.error.message,
        details: payload.error.details,
      };
    }
  } catch {
    // Non-JSON error body.
  }
  return {
    code: `HTTP_${response.status}`,
    message: `Request failed with status ${response.status}.`,
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const init: RequestInit = {
    method,
    headers,
    signal: options.signal,
    cache: "no-store",
    credentials: "include",
  };
  if (method !== "GET") {
    const csrf = readCsrfToken();
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(options.body);
  }

  const url = `${API_BASE}${API_PREFIX}${path}${buildQuery(options.query)}`;
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(
      "Could not reach the Stride Style API. Check that the server is running.",
      "NETWORK_ERROR",
      0,
    );
  }

  if (!response.ok) {
    const error = await parseError(response);
    throw new ApiError(error.message, error.code, response.status);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

/** Token storage helpers. Separate keys keep admin and customer sessions apart. */
export const ADMIN_TOKEN_KEY = "stridestyle_admin_token";
export const ADMIN_PROFILE_KEY = "stridestyle_admin_profile";
export const CUSTOMER_SESSION_KEY = "stridestyle_customer_session";

export function readAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function readCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)ss_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function readCustomerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CUSTOMER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      accessToken?: string;
      state?: { session?: { accessToken?: string } };
    };
    return parsed.accessToken ?? parsed.state?.session?.accessToken ?? null;
  } catch {
    return null;
  }
}
