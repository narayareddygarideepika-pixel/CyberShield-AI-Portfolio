export type RecruiterIndicator = {
  category: string;
  title: string;
  severity: "low" | "medium" | "high";
  score_contribution: number;
  explanation: string;
  evidence: string[];
};

export type RecruiterCheckResult = {
  check_id: number;
  recruiter_name: string | null;
  company: string | null;
  risk_level: "low" | "medium" | "high" | "critical";
  risk_score: number;
  created_at: string;
  indicators: RecruiterIndicator[];
  evidence: { category: string; text: string }[];
  summary: string;
  recommendations: string[];
  verification_steps: string[];
};

export type RecruiterCheckSummary = Pick<RecruiterCheckResult, "check_id" | "recruiter_name" | "company" | "risk_level" | "risk_score" | "created_at">;

export type RecruiterCheckInput = {
  recruiter_name?: string;
  email?: string;
  phone?: string;
  company?: string;
  website?: string;
  message?: string;
};

export function recruiterRiskLabel(level: string): string {
  return `${level.charAt(0).toUpperCase()}${level.slice(1)} risk`;
}

export function formatRecruiterDate(value: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}