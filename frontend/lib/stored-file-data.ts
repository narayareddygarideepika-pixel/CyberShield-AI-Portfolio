import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { StoredFileSummary } from "@/lib/stored-file";

export async function loadStoredFiles(token: string): Promise<StoredFileSummary[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/files`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as StoredFileSummary[];
  } catch {
    return null;
  }
}