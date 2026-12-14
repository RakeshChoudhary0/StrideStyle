import { describe, expect, it } from "vitest";
import { isPublicRoute, LOGIN_ROUTE, PUBLIC_ROUTES } from "./routes";

describe("isPublicRoute", () => {
  it("matches every entry in PUBLIC_ROUTES", () => {
    for (const route of PUBLIC_ROUTES) {
      expect(isPublicRoute(route)).toBe(true);
    }
  });

  it("ignores query strings, hashes and trailing slashes", () => {
    expect(isPublicRoute("/reset-password?token=abc")).toBe(true);
    expect(isPublicRoute("/reset-password/#top")).toBe(true);
    expect(isPublicRoute("/login/?next=/orders")).toBe(true);
  });

  it("rejects protected paths", () => {
    expect(isPublicRoute("/")).toBe(false);
    expect(isPublicRoute("/orders")).toBe(false);
    expect(isPublicRoute("/login-help")).toBe(false);
  });

  it("sends signed-out visitors to a route that is itself public", () => {
    expect(LOGIN_ROUTE).toBe("/login");
    expect(isPublicRoute(LOGIN_ROUTE)).toBe(true);
  });
});
