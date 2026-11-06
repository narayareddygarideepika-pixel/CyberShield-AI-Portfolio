import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { ResumeDraftRecord, ResumeDraftSummary } from "@/lib/resume-drafts";

export async function loadResumeDrafts(token: string): Promise<ResumeDraftSummary[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/resume-drafts`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as ResumeDraftSummary[];
  } catch {
    return null;
  }
}

export async function loadResumeDraft(token: string, draftId: number): Promise<ResumeDraftRecord | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/resume-drafts/${draftId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as ResumeDraftRecord;
  } catch {
    return null;
  }
}