import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

const MAX_CONTENT_LENGTH = 10_000;

export async function POST(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to analyze an offer." }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter an offer message to analyze." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || !("content" in payload) || typeof payload.content !== "string") {
    return NextResponse.json({ message: "Enter an offer message to analyze." }, { status: 422 });
  }
  if (payload.content.length > MAX_CONTENT_LENGTH) {
    return NextResponse.json({ message: "Offer messages must be 10,000 characters or fewer." }, { status: 422 });
  }

  try {
    const upstream = await fetch(`${API_BASE_URL}/api/job-offers/analyze`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    if (upstream.ok) return NextResponse.json(await upstream.json(), { status: upstream.status });
    if (upstream.status === 401) return NextResponse.json({ message: "Your session expired. Sign in again." }, { status: 401 });
    if (upstream.status === 422 || upstream.status === 400) {
      return NextResponse.json({ message: "Check the offer text and optional details, then try again." }, { status: upstream.status });
    }
    return NextResponse.json({ message: "Unable to analyze this offer right now." }, { status: 502 });
  } catch {
    return NextResponse.json({ message: "Unable to analyze this offer right now." }, { status: 503 });
  }
}