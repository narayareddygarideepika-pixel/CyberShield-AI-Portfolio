import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

type RouteContext = { params: Promise<{ fileId: string }> };

export async function DELETE(_request: Request, { params }: RouteContext) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to delete this file." }, { status: 401 });
  const { fileId } = await params;
  if (!/^\d+$/.test(fileId)) return NextResponse.json({ message: "File not found." }, { status: 404 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/files/${fileId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (response.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : "File not found." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to delete this file." }, { status: 503 });
  }
}