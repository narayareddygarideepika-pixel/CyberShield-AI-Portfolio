import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

type RouteContext = { params: Promise<{ draftId: string }> };

async function getDraft(draftId: string, token: string) {
  return fetch(`${API_BASE_URL}/api/resume-drafts/${draftId}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export async function GET(_request: Request, { params }: RouteContext) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to view this resume." }, { status: 401 });
  const { draftId } = await params;
  if (!/^\d+$/.test(draftId)) return NextResponse.json({ message: "Resume draft not found." }, { status: 404 });
  try {
    const response = await getDraft(draftId, token);
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body);
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : "Resume draft not found." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to load this resume." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to delete this resume." }, { status: 401 });
  const { draftId } = await params;
  if (!/^\d+$/.test(draftId)) return NextResponse.json({ message: "Resume draft not found." }, { status: 404 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/resume-drafts/${draftId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (response.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : "Resume draft not found." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to delete this resume." }, { status: 503 });
  }
}