import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";

export async function requireUser(path: string) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect(`/login?next=${encodeURIComponent(path)}`);
  const result = await loadCurrentUser(token);
  if (result.status === "unauthorized") redirect("/login?expired=1");
  if (result.status === "error") return null;
  return { token, user: result.user };
}