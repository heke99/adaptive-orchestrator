import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const baseUrl = process.env.CONTROL_API_URL ?? "http://localhost:8000";
  const token = process.env.CONTROL_API_DEMO_TOKEN ?? "local-shadow-token-change-me";
  const tenantId = process.env.NEXT_PUBLIC_DEMO_TENANT_ID ?? "00000000-0000-4000-8000-000000000001";
  const incoming = request.headers.get("content-type");
  const requestBody =
    request.method === "GET" || request.method === "HEAD" ? null : await request.text();
  const response = await fetch(`${baseUrl}/api/${path.join("/")}${request.nextUrl.search}`, {
    method: request.method,
    headers: {
      authorization: `Bearer ${token}`,
      "x-tenant-id": tenantId,
      ...(incoming ? { "content-type": incoming } : {}),
    },
    ...(requestBody === null ? {} : { body: requestBody }),
    cache: "no-store",
  });
  const body = await response.arrayBuffer();
  return new NextResponse(body, {
    status: response.status,
    headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
  });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
