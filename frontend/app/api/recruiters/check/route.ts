import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

const VALIDATION_FALLBACK = "Please check the supplied recruiter details and try again.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validationMessage(body: unknown): string {
  if (!isRecord(body) || !Array.isArray(body.detail)) return VALIDATION_FALLBACK;

  const errors = body.detail.filter(isRecord);
  const hasFieldError = (field: string) =>
    errors.some((error) => Array.isArray(error.loc) && error.loc.includes(field));
  const messages: string[] = [];

  if (hasFieldError("email")) messages.push("Please enter a valid recruiter email address.");
  if (hasFieldError("website")) messages.push("Please enter a valid website URL beginning with https:// or http://.");
  if (messages.length > 0) return messages.join(" ");

  const missingDetails = errors.some(
    (error) =>
      Array.isArray(error.loc) &&
      error.loc.length === 1 &&
      error.loc[0] === "body" &&
      error.type === "value_error",
  );
  return missingDetails ? "Please enter at least one recruiter or company detail." : VALIDATION_FALLBACK;
}

export async function POST(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to check recruiter details." }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter recruiter, company, or message details." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ message: "Enter recruiter, company, or message details." }, { status: 422 });
  }
  if ("message" in payload && typeof payload.message === "string" && payload.message.length > 10_000) {
    return NextResponse.json({ message: "Messages must be 10,000 characters or fewer." }, { status: 422 });
  }

  try {
    const upstream = await fetch(`${API_BASE_URL}/api/recruiters/check`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    if (upstream.ok) return NextResponse.json(await upstream.json(), { status: upstream.status });
    if (upstream.status === 401) return NextResponse.json({ message: "Your session expired. Sign in again." }, { status: 401 });
    if (upstream.status === 422 || upstream.status === 400) {
      const body = await upstream.json().catch(() => null);
      return NextResponse.json({ message: validationMessage(body) }, { status: upstream.status });
    }
    return NextResponse.json({ message: "Unable to check these details right now." }, { status: 502 });
  } catch {
    return NextResponse.json({ message: "Unable to check these details right now." }, { status: 503 });
  }
}