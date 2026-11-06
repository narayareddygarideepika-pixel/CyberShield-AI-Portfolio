import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

export async function GET() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to view saved resumes." }, { status: 401 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/resume-drafts`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body);
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : "Unable to load saved resumes." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to load saved resumes." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to save a resume." }, { status: 401 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter valid resume details." }, { status: 400 });
  }
  try {
    const response = await fetch(`${API_BASE_URL}/api/resume-drafts`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body, { status: response.status });
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : body?.detail || "Unable to save this resume." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to save this resume." }, { status: 503 });
  }
}