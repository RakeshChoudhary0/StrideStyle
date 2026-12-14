import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  BASE_URL,
  buildQueryString,
  request,
  reviveDates,
  setUnauthorizedHandler,
} from "./http";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  setUnauthorizedHandler(null);
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("buildQueryString", () => {
  it("skips undefined and the 'all' sentinel", () => {
    expect(
      buildQueryString({
        search: "tee",
        status: "all",
        page: 2,
        verified: false,
        empty: undefined,
        nothing: null,
      })
    ).toBe("?search=tee&page=2&verified=false");
  });

  it("returns an empty string when every value is skipped", () => {
    expect(buildQueryString({ status: "all", search: undefined })).toBe("");
  });
});

describe("reviveDates", () => {
  it("converts every known timestamp field, including nested ones", () => {
    const input = {
      createdAt: "2026-01-02T03:04:05.000Z",
      updatedAt: "2026-02-03T04:05:06.000Z",
      verifiedTime: "2026-03-04T05:06:07.000Z",
      lastOrderDate: "2026-04-05T06:07:08.000Z",
      validFrom: "2026-05-06T07:08:09.000Z",
      validUntil: "2026-06-07T08:09:10.000Z",
      nested: [
        {
          createdAt: "2026-07-08T09:10:11.000Z",
          name: "nested",
        },
      ],
    };

    const result = reviveDates(input);

    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.createdAt).toEqual(new Date("2026-01-02T03:04:05.000Z"));
    expect(result.updatedAt).toBeInstanceOf(Date);
    expect(result.verifiedTime).toBeInstanceOf(Date);
    expect(result.lastOrderDate).toBeInstanceOf(Date);
    expect(result.validFrom).toBeInstanceOf(Date);
    expect(result.validUntil).toBeInstanceOf(Date);
    expect(result.nested[0]?.createdAt).toBeInstanceOf(Date);
    expect(result.nested[0]?.name).toBe("nested");
  });

  it("leaves unknown fields, plain dates and invalid values alone", () => {
    const existing = new Date("2026-01-01T00:00:00.000Z");
    const input = {
      createdAt: "2026-01-02",
      validFrom: "not-a-date",
      arbitraryDate: "2026-01-02T03:04:05.000Z",
      alreadyParsed: existing,
      count: 4,
      flag: true,
      missing: null,
    };

    const result = reviveDates(input);

    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.validFrom).toBe("not-a-date");
    expect(result.arbitraryDate).toBe("2026-01-02T03:04:05.000Z");
    expect(result.alreadyParsed).toBe(existing);
    expect(result.count).toBe(4);
    expect(result.flag).toBe(true);
    expect(result.missing).toBeNull();
  });
});

describe("request", () => {
  it("sends cookie credentials and revives dates in the response", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ id: "ord-1", createdAt: "2026-01-02T03:04:05.000Z" })
    );

    const result = await request<{ id: string; createdAt: Date }>("/orders/ord-1");

    expect(result.id).toBe("ord-1");
    expect(result.createdAt).toBeInstanceOf(Date);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE_URL}/orders/ord-1`);
    expect(init).toMatchObject({ method: "GET", credentials: "include" });
    expect((init?.headers as Record<string, string>)["X-Requested-By"]).toBeUndefined();
  });

  it("adds X-Requested-By, JSON headers and a body on writes", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "adm-1" }));

    await request("/auth/login", {
      method: "POST",
      body: { email: "admin@example.com", password: "secret", rememberMe: true },
      query: { status: "all", page: 2, search: undefined },
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE_URL}/auth/login?page=2`);

    const headers = init?.headers as Record<string, string>;
    expect(headers["X-Requested-By"]).toBe("stride-admin");
    expect(headers["Content-Type"]).toBe("application/json");
    expect(init?.body).toBe(
      JSON.stringify({
        email: "admin@example.com",
        password: "secret",
        rememberMe: true,
      })
    );
  });

  it("returns undefined for a 204 response", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(request<void>("/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  });

  it("throws ApiError with the server code and message", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." } },
        401
      )
    );

    const error = await request("/auth/login", {
      method: "POST",
      body: { email: "admin@example.com", password: "wrong" },
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      name: "ApiError",
      message: "Invalid email or password.",
      code: "INVALID_CREDENTIALS",
      status: 401,
    });
  });

  it("falls back to a generic message when the error body is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("Bad gateway", { status: 502 }));

    const error = await request("/orders").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: "Request failed with status 502.",
      code: "HTTP_502",
      status: 502,
    });
  });
});

describe("401 handling", () => {
  const unauthorizedError = {
    error: { code: "UNAUTHORIZED", message: "Authentication required." },
  };

  /** Stands in for window.location so redirects are observable in node tests. */
  function stubBrowser(pathname: string) {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { pathname, assign } });
    return assign;
  }

  it("clears auth for a 401 outside /auth/login", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(jsonResponse(unauthorizedError, 401));

    await expect(request("/auth/me")).rejects.toBeInstanceOf(ApiError);

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("does not redirect when the boot-time /auth/me probe gets a 401", async () => {
    const assign = stubBrowser("/reset-password");
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(jsonResponse(unauthorizedError, 401));

    await expect(
      request("/auth/me", { skipUnauthorizedRedirect: true })
    ).rejects.toBeInstanceOf(ApiError);

    // Signed-out state is recorded quietly; the page the operator opened stays.
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it("redirects to /login for a 401 on a protected path", async () => {
    const assign = stubBrowser("/orders");
    setUnauthorizedHandler(vi.fn());
    fetchMock.mockResolvedValue(jsonResponse(unauthorizedError, 401));

    await expect(request("/orders")).rejects.toBeInstanceOf(ApiError);

    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith("/login");
  });

  it("does not redirect for a 401 while on a public path", async () => {
    const assign = stubBrowser("/reset-password");
    setUnauthorizedHandler(vi.fn());
    fetchMock.mockResolvedValue(jsonResponse(unauthorizedError, 401));

    await expect(request("/orders")).rejects.toBeInstanceOf(ApiError);

    expect(assign).not.toHaveBeenCalled();
  });

  it("does not redirect for a 401 while already on /login", async () => {
    const assign = stubBrowser("/login");
    setUnauthorizedHandler(vi.fn());
    fetchMock.mockResolvedValue(jsonResponse(unauthorizedError, 401));

    await expect(request("/orders")).rejects.toBeInstanceOf(ApiError);

    expect(assign).not.toHaveBeenCalled();
  });

  it("does not clear auth for a failed login", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." } },
        401
      )
    );

    await expect(
      request("/auth/login", { method: "POST", body: { email: "a@b.com", password: "x" } })
    ).rejects.toBeInstanceOf(ApiError);

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
