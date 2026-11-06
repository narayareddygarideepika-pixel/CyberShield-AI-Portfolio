import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

async function proxyProfile(method: "GET" | "PATCH", payload?: unknown) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to view your profile." }, { status: 401 });

  try {
    const upstream = await fetch(`${API_BASE_URL}/api/auth/me`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
      cache: "no-store",
    });
    const body = await upstream.json().catch(() => null);
    if (upstream.ok) return NextResponse.json(body, { status: upstream.status });
    return NextResponse.json(
      { message: upstream.status === 401 ? "Your session expired." : body?.detail || "Unable to update your profile." },
      { status: upstream.status },
    );
  } catch {
    return NextResponse.json({ message: "Unable to reach your account right now." }, { status: 503 });
  }
}

export async function GET() {
  return proxyProfile("GET");
}

export async function PATCH(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter a valid profile name." }, { status: 400 });
  }
  return proxyProfile("PATCH", payload);
}