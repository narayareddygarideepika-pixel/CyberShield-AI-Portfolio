import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { RecruiterCheckResult, RecruiterCheckSummary } from "@/lib/recruiter";

export async function loadRecruiterHistory(token: string): Promise<RecruiterCheckSummary[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/recruiters`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as RecruiterCheckSummary[];
  } catch {
    return null;
  }
}

export async function loadRecruiterCheck(token: string, checkId: string): Promise<RecruiterCheckResult | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/recruiters/${checkId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as RecruiterCheckResult;
  } catch {
    return null;
  }
}