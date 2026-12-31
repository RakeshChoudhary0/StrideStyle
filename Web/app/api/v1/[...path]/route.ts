import { NextRequest, NextResponse } from "next/server";

const API_ORIGIN =
  process.env.FASTIFY_URL?.replace(/\/$/, "") ||
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:8090";

async function proxy(request: NextRequest, pathSegments: string[]) {
  const path = "/" + pathSegments.join("/");
  const url = `${API_ORIGIN}/api/v1${path}${request.nextUrl.search}`;
  const headers = new Headers();
  // Forward relevant headers
  for (const [key, value] of request.headers.entries()) {
    if (
      key.toLowerCase() === "host" ||
      key.toLowerCase() === "connection" ||
      key.toLowerCase() === "content-length"
    )
      continue;
    headers.set(key, value);
  }
  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }
  const upstream = await fetch(url, init);
  const responseHeaders = new Headers();
  for (const [key, value] of upstream.headers.entries()) {
    if (key.toLowerCase() === "content-encoding" || key.toLowerCase() === "transfer-encoding") continue;
    responseHeaders.append(key, value);
  }
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

type Ctx = { params: Promise<{ path: string[] }> };
async function run(request: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(request, path ?? []);
}
export async function GET(request: NextRequest, ctx: Ctx) { return run(request, ctx); }
export async function POST(request: NextRequest, ctx: Ctx) { return run(request, ctx); }
export async function PUT(request: NextRequest, ctx: Ctx) { return run(request, ctx); }
export async function PATCH(request: NextRequest, ctx: Ctx) { return run(request, ctx); }
export async function DELETE(request: NextRequest, ctx: Ctx) { return run(request, ctx); }
export async function OPTIONS(request: NextRequest, ctx: Ctx) { return run(request, ctx); }
