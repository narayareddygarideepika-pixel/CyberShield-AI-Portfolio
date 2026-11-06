import { AccountPreferences } from "@/lib/preferences";

export type DashboardUser = {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  created_at: string;
  preferences?: AccountPreferences;
};

export type RiskDistribution = {
  low: number;
  medium: number;
  high: number;
  critical: number;
};

export type DashboardAlert = {
  id: number;
  alert_type: string;
  title: string;
  message: string;
  risk_level: string;
  is_read: boolean;
  created_at: string;
};

export type DashboardScan = {
  scan_type: string;
  risk_level: string;
  created_at: string;
};

export type DashboardSummary = {
  protection_score: number | null;
  protection_status: "ready" | "protected" | "needs_attention";
  total_job_offers: number;
  suspicious_offers: number;
  high_risk_offers: number;
  critical_risk_offers: number;
  total_scans: number;
  risk_distribution: RiskDistribution;
  recent_alerts: DashboardAlert[];
  recent_scans: DashboardScan[];
  security_insights: string[];
};

export function protectionScoreLabel(score: number | null): string {
  if (score === null) return "Not enough data";
  return `${Math.max(0, Math.min(100, Math.round(score)))}`;
}

export function formatScanType(scanType: string): string {
  const labels: Record<string, string> = {
    job_offer: "Job offer",
    phishing: "Phishing link",
    fraud: "Fraud message",
    recruiter: "Recruiter",
    privacy: "Privacy check",
  };
  return labels[scanType] || "Security check";
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}