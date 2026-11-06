export type FraudIndicator = {
  category: string;
  title: string;
  severity: "low" | "medium" | "high";
  score_contribution: number;
  explanation: string;
  evidence: string[];
};

export type FraudScanResult = {
  scan_id: number;
  risk_level: "low" | "medium" | "high" | "critical";
  risk_score: number;
  created_at: string;
  indicators: FraudIndicator[];
  evidence: { category: string; text: string }[];
  summary: string;
  recommendations: string[];
  verification_steps: string[];
};

export type FraudScanSummary = Pick<FraudScanResult, "scan_id" | "risk_level" | "risk_score" | "created_at">;

export type FraudScanInput = {
  content: string;
  company_name?: string;
  recruiter_name?: string;
  recruiter_email?: string;
  job_role?: string;
};

export function fraudRiskLabel(level: string): string {
  return `${level.charAt(0).toUpperCase()}${level.slice(1)} risk`;
}

export function formatFraudDate(value: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}