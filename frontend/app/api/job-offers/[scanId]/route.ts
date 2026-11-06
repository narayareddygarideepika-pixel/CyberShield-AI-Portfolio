import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

type RouteContext = { params: Promise<{ scanId: string }> };

async function proxyScan(scanId: string, method: "GET" | "DELETE") {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to access this scan." }, { status: 401 });
  if (!/^\d+$/.test(scanId)) return NextResponse.json({ message: "Scan not found." }, { status: 404 });

  try {
    const upstream = await fetch(`${API_BASE_URL}/api/job-offers/${scanId}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (method === "DELETE" && upstream.status === 204) return new NextResponse(null, { status: 204 });
    if (upstream.ok) return NextResponse.json(await upstream.json(), { status: upstream.status });
    if (upstream.status === 404) return NextResponse.json({ message: "Scan not found." }, { status: 404 });
    return NextResponse.json({ message: upstream.status === 401 ? "Your session expired." : "Unable to access this scan." }, { status: upstream.status === 401 ? 401 : 502 });
  } catch {
    return NextResponse.json({ message: "Unable to access this scan." }, { status: 503 });
  }
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { scanId } = await params;
  return proxyScan(scanId, "GET");
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { scanId } = await params;
  return proxyScan(scanId, "DELETE");
}