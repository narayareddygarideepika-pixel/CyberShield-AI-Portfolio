import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

async function getToken() {
  return (await cookies()).get(AUTH_COOKIE_NAME)?.value;
}

export async function GET() {
  const token = await getToken();
  if (!token) return NextResponse.json({ message: "Sign in to view saved roadmaps." }, { status: 401 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/career-roadmaps`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body);
    return NextResponse.json({ message: body?.detail || "Unable to load saved roadmaps." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to load saved roadmaps." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const token = await getToken();
  if (!token) return NextResponse.json({ message: "Sign in to generate a career roadmap." }, { status: 401 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter valid roadmap details." }, { status: 400 });
  }
  try {
    const response = await fetch(`${API_BASE_URL}/api/career-roadmaps`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body, { status: response.status });
    return NextResponse.json({ message: body?.detail || "Unable to generate a roadmap." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to reach the career roadmap service." }, { status: 503 });
  }
}