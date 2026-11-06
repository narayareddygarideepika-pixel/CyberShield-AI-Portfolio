import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function GET() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to view your files." }, { status: 401 });
  try {
    const response = await fetch(`${API_BASE_URL}/api/files`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body);
    return NextResponse.json({ message: response.status === 401 ? "Your session expired." : "Unable to load files." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to load files." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to upload files." }, { status: 401 });
  const filename = request.headers.get("x-file-name");
  if (!filename) return NextResponse.json({ message: "Choose a file to upload." }, { status: 400 });
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_SIZE) {
    return NextResponse.json({ message: "Files must be 5 MB or smaller." }, { status: 413 });
  }
  try {
    const content = await request.arrayBuffer();
    if (content.byteLength > MAX_FILE_SIZE) {
      return NextResponse.json({ message: "Files must be 5 MB or smaller." }, { status: 413 });
    }
    const response = await fetch(`${API_BASE_URL}/api/files`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "X-File-Name": filename,
        "Content-Type": request.headers.get("content-type") || "application/octet-stream",
      },
      body: content,
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (response.ok) return NextResponse.json(body, { status: response.status });
    return NextResponse.json({ message: body?.detail || "Unable to upload this file." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to upload this file." }, { status: 503 });
  }
}