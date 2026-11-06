import { NextResponse } from "next/server";

import { API_BASE_URL, safeAuthMessage } from "@/lib/auth-session";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter your name, email, and password." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    if (!upstream.ok) {
      return NextResponse.json(
        { message: safeAuthMessage(upstream.status, true) },
        { status: upstream.status },
      );
    }
    return NextResponse.json({ ok: true }, { status: upstream.status });
  } catch {
    return NextResponse.json({ message: safeAuthMessage(503, true) }, { status: 503 });
  }
}