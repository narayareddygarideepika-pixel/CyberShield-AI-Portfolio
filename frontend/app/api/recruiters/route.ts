import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

export async function GET() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to view recruiter check history." }, { status: 401 });
  try {
    const upstream = await fetch(`${API_BASE_URL}/api/recruiters`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (upstream.ok) return NextResponse.json(await upstream.json());
    return NextResponse.json({ message: upstream.status === 401 ? "Your session expired." : "Unable to load recruiter history." }, { status: upstream.status === 401 ? 401 : 502 });
  } catch {
    return NextResponse.json({ message: "Unable to load recruiter history." }, { status: 503 });
  }
}