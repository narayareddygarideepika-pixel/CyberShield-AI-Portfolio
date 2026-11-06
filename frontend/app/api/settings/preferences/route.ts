import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

async function proxyPreferences(method: "GET" | "PUT", payload?: unknown) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to manage preferences." }, { status: 401 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/settings/preferences`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body, { status: response.status });
    return NextResponse.json(
      { message: response.status === 401 ? "Your session expired." : body?.detail || "Unable to save preferences." },
      { status: response.status },
    );
  } catch {
    return NextResponse.json({ message: "Unable to reach account preferences." }, { status: 503 });
  }
}

export async function GET() {
  return proxyPreferences("GET");
}

export async function PUT(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter valid preference values." }, { status: 400 });
  }
  return proxyPreferences("PUT", payload);
}