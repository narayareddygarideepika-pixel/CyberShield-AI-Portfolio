import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { JobOfferScanResult, JobOfferScanSummary } from "@/lib/job-offers";

export async function loadJobOfferHistory(token: string): Promise<JobOfferScanSummary[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/job-offers`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as JobOfferScanSummary[];
  } catch {
    return null;
  }
}

export async function loadJobOfferScan(token: string, scanId: string): Promise<JobOfferScanResult | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/job-offers/${scanId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as JobOfferScanResult;
  } catch {
    return null;
  }
}