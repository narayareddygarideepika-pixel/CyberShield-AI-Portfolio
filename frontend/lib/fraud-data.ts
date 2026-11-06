import "server-only";

import { API_BASE_URL } from "@/lib/auth-session";
import { FraudScanResult, FraudScanSummary } from "@/lib/fraud";

export async function loadFraudHistory(token: string): Promise<FraudScanSummary[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/fraud`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as FraudScanSummary[];
  } catch {
    return null;
  }
}

export async function loadFraudScan(token: string, scanId: string): Promise<FraudScanResult | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/fraud/${scanId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as FraudScanResult;
  } catch {
    return null;
  }
}