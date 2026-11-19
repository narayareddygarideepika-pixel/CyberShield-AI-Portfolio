import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

type RouteContext = { params: Promise<{ roadmapId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to view this roadmap." }, { status: 401 });
  const { roadmapId } = await params;
  if (!/^\d+$/.test(roadmapId)) return NextResponse.json({ message: "Career roadmap not found." }, { status: 404 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/career-roadmaps/${roadmapId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body);
    return NextResponse.json({ message: body?.detail || "Career roadmap not found." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to load this roadmap." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to delete this roadmap." }, { status: 401 });
  const { roadmapId } = await params;
  if (!/^\d+$/.test(roadmapId)) return NextResponse.json({ message: "Career roadmap not found." }, { status: 404 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/career-roadmaps/${roadmapId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (response.status === 204) return new NextResponse(null, { status: 204 });
    const body = await response.json().catch(() => null);
    return NextResponse.json({ message: body?.detail || "Career roadmap not found." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to delete this roadmap." }, { status: 503 });
  }
}