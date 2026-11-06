export type JobOfferIndicator = {
  category: string;
  title: string;
  severity: "low" | "medium" | "high";
  score_contribution: number;
  explanation: string;
  evidence: string[];
};

export type JobOfferScanResult = {
  scan_id: number;
  company_name: string | null;
  job_role: string | null;
  risk_level: "low" | "medium" | "high" | "critical";
  risk_score: number;
  created_at: string;
  indicators: JobOfferIndicator[];
  evidence: { category: string; text: string }[];
  summary: string;
  recommendations: string[];
  verification_steps: string[];
};

export type JobOfferScanSummary = Pick<
  JobOfferScanResult,
  "scan_id" | "company_name" | "job_role" | "risk_level" | "risk_score" | "created_at"
>;

export type JobOfferInput = {
  content: string;
  company_name?: string;
  recruiter_name?: string;
  recruiter_email?: string;
  company_website?: string;
  job_role?: string;
};

export function riskLabel(level: string): string {
  return `${level.charAt(0).toUpperCase()}${level.slice(1)} risk`;
}

export function formatScanDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}