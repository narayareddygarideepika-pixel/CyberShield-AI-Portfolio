import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

type RouteContext = { params: Promise<{ alertId: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to update alerts." }, { status: 401 });
  const { alertId } = await params;
  if (!/^\d+$/.test(alertId)) return NextResponse.json({ message: "Alert not found." }, { status: 404 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter a valid read state." }, { status: 400 });
  }
  try {
    const response = await fetch(`${API_BASE_URL}/api/alerts/${alertId}/read`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body);
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : body?.detail || "Unable to update this alert." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to update this alert." }, { status: 503 });
  }
}