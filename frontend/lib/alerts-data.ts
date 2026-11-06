import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { AlertFeed } from "@/lib/alerts";

export async function loadAlerts(token: string): Promise<AlertFeed | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/alerts`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as AlertFeed;
  } catch {
    return null;
  }
}