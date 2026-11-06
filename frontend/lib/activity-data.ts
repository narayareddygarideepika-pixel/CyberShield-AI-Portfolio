import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { ActivityEntry } from "@/lib/activity";

export async function loadActivity(token: string): Promise<ActivityEntry[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/activity`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as ActivityEntry[];
  } catch {
    return null;
  }
}