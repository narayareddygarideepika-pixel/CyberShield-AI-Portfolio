import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME, safeAuthMessage } from "@/lib/auth-session";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter your email and password." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = (await upstream.json().catch(() => null)) as
      | { access_token?: string; expires_in?: number }
      | null;

    if (!upstream.ok || !body?.access_token) {
      return NextResponse.json(
        { message: safeAuthMessage(upstream.status) },
        { status: upstream.ok ? 502 : upstream.status },
      );
    }

    let defaultDashboard: "command_center" | "security_center" = "command_center";
    try {
      const preferencesResponse = await fetch(`${API_BASE_URL}/api/settings/preferences`, {
        headers: { Authorization: `Bearer ${body.access_token}` },
        cache: "no-store",
      });
      if (preferencesResponse.ok) {
        const preferences = await preferencesResponse.json() as { default_dashboard?: string };
        if (preferences.default_dashboard === "security_center") defaultDashboard = "security_center";
      }
    } catch {
      // Successful authentication should not depend on the optional landing preference fetch.
    }

    const response = NextResponse.json({ ok: true, default_dashboard: defaultDashboard });
    response.cookies.set(AUTH_COOKIE_NAME, body.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.max(body.expires_in ?? 1800, 60),
    });
    return response;
  } catch {
    return NextResponse.json({ message: safeAuthMessage(503) }, { status: 503 });
  }
}