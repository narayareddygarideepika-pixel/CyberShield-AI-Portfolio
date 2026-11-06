import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

export async function GET(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to view alerts." }, { status: 401 });
  const query = new URL(request.url).searchParams;
  const search = new URLSearchParams();
  if (query.has("unread_only")) search.set("unread_only", query.get("unread_only") || "false");
  if (query.has("limit")) search.set("limit", query.get("limit") || "100");
  try {
    const response = await fetch(`${API_BASE_URL}/api/alerts?${search.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body);
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : "Unable to load alerts." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to load alerts." }, { status: 503 });
  }
}