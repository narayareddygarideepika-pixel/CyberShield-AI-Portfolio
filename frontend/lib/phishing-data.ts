import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { PhishingScanResult, PhishingScanSummary } from "@/lib/phishing";

export async function loadPhishingHistory(token: string): Promise<PhishingScanSummary[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/phishing`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as PhishingScanSummary[];
  } catch {
    return null;
  }
}

export async function loadPhishingScan(token: string, scanId: string): Promise<PhishingScanResult | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/phishing/${scanId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as PhishingScanResult;
  } catch {
    return null;
  }
}