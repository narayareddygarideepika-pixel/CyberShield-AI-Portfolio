import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

type RouteContext = { params: Promise<{ checkId: string }> };

async function proxyCheck(checkId: string, method: "GET" | "DELETE") {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to access this check." }, { status: 401 });
  if (!/^\d+$/.test(checkId)) return NextResponse.json({ message: "Check not found." }, { status: 404 });
  try {
    const upstream = await fetch(`${API_BASE_URL}/api/recruiters/${checkId}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (method === "DELETE" && upstream.status === 204) return new NextResponse(null, { status: 204 });
    if (upstream.ok) return NextResponse.json(await upstream.json(), { status: upstream.status });
    if (upstream.status === 404) return NextResponse.json({ message: "Check not found." }, { status: 404 });
    return NextResponse.json({ message: upstream.status === 401 ? "Your session expired." : "Unable to access this check." }, { status: upstream.status === 401 ? 401 : 502 });
  } catch {
    return NextResponse.json({ message: "Unable to access this check." }, { status: 503 });
  }
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { checkId } = await params;
  return proxyCheck(checkId, "GET");
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { checkId } = await params;
  return proxyCheck(checkId, "DELETE");
}