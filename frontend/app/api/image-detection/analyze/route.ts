import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_BASE_URL, AUTH_COOKIE_NAME } from "@/lib/auth-session";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ message: "Sign in to analyze an image." }, { status: 401 });
  const filename = request.headers.get("x-file-name");
  if (!filename) return NextResponse.json({ message: "Choose an image to analyze." }, { status: 400 });
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_SIZE) {
    return NextResponse.json({ message: "Images must be 5 MB or smaller." }, { status: 413 });
  }

  try {
    const content = await request.arrayBuffer();
    if (content.byteLength > MAX_FILE_SIZE) {
      return NextResponse.json({ message: "Images must be 5 MB or smaller." }, { status: 413 });
    }
    const response = await fetch(`${API_BASE_URL}/api/image-detection/analyze`, {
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
    return NextResponse.json({ message: body?.detail || "Unable to analyze this image." }, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to analyze this image right now." }, { status: 503 });
  }
}