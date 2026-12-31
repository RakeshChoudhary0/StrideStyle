import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { testEnv } from "./helpers.js";

describe("app routes", () => {
  it("exposes a health probe", async () => {
    const app = await buildApp({ env: testEnv() });
    const response = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { status: string; mongo: string };
    expect(body.status).toBe("ok");
    expect(body.mongo).toBe("disconnected");
    await app.close();
  });

  it("returns a structured 404 for unknown routes", async () => {
    const app = await buildApp({ env: testEnv() });
    const response = await app.inject({ method: "GET", url: "/api/v1/nope" });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
    await app.close();
  });

  it("rejects admin product access without a token", async () => {
    const app = await buildApp({ env: testEnv() });
    const response = await app.inject({ method: "GET", url: "/api/v1/admin/products" });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
    await app.close();
  });

  it("logs in an admin and resolves /me with the bearer token", async () => {
    const env = testEnv();
    const app = await buildApp({ env });

    const bad = await app.inject({
      method: "POST",
      url: "/api/v1/admin/auth/login",
      payload: { email: env.ADMIN_EMAIL, password: "wrong-password" },
    });
    expect(bad.statusCode).toBe(401);

    const login = await app.inject({
      method: "POST",
      url: "/api/v1/admin/auth/login",
      payload: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    const { token, admin } = login.json() as { token: string; admin: { email: string; role: string } };
    expect(admin.email).toBe(env.ADMIN_EMAIL);
    expect(admin.role).toBe("super_admin");

    const me = await app.inject({
      method: "GET",
      url: "/api/v1/admin/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({ admin: { email: env.ADMIN_EMAIL } });

    const uploadSign = await app.inject({
      method: "POST",
      url: "/api/v1/admin/uploads/sign",
      headers: { authorization: `Bearer ${token}` },
      payload: { filename: "tee.jpg", contentType: "image/jpeg" },
    });
    // R2 is not configured in the test env, so the endpoint must fail cleanly.
    expect(uploadSign.statusCode).toBe(503);
    expect(uploadSign.json()).toMatchObject({ error: { code: "UPLOAD_NOT_CONFIGURED" } });

    await app.close();
  });

  it("validates request bodies with Zod", async () => {
    const env = testEnv();
    const app = await buildApp({ env });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/admin/auth/login",
      payload: { email: "not-an-email", password: "x" },
    });
    expect(login.statusCode).toBe(400);
    expect(login.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    await app.close();
  });

  it("rejects customer order access without a session", async () => {
    const app = await buildApp({ env: testEnv() });
    const response = await app.inject({ method: "GET", url: "/api/v1/store/orders" });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("signs Cloudinary uploads when configured", async () => {
    const env = testEnv({
      UPLOAD_DRIVER: "cloudinary",
      CLOUDINARY_CLOUD_NAME: "demo-cloud",
      CLOUDINARY_API_KEY: "demo-key",
      CLOUDINARY_API_SECRET: "demo-secret",
    });
    const app = await buildApp({ env });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/admin/auth/login",
      payload: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
    });
    const { token } = login.json() as { token: string };
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/admin/uploads/sign",
      headers: { authorization: `Bearer ${token}` },
      payload: { filename: "hoodie.png", contentType: "image/png", folder: "products" },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { driver: string; uploadUrl: string; publicUrl: string; fields: Record<string, string> };
    expect(body.driver).toBe("cloudinary");
    expect(body.uploadUrl).toContain("demo-cloud");
    expect(body.publicUrl).toContain("res.cloudinary.com/demo-cloud");
    expect(body.fields.signature).toHaveLength(40);
    await app.close();
  });
});
