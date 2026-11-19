import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

export async function POST(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to use Interview Coach." }, { status: 401 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter valid interview details." }, { status: 400 });
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/ai/interview-coach`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body, { status: response.status });
    return NextResponse.json({ message: body?.detail || "The AI interview service is unavailable." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to reach the AI interview service." }, { status: 503 });
  }
}