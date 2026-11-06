export type PhishingIndicator = {
  category: string;
  title: string;
  severity: "low" | "medium" | "high";
  score_contribution: number;
  explanation: string;
  evidence: string[];
};

export type URLStructure = {
  scheme: string;
  hostname: string;
  port: number | null;
  subdomain_count: number;
  path: string;
  query_parameter_count: number;
  userinfo_removed: boolean;
  query_values_redacted: boolean;
};

export type PhishingScanResult = {
  scan_id: number;
  url: string;
  risk_level: "low" | "medium" | "high" | "critical";
  risk_score: number;
  created_at: string;
  indicators: PhishingIndicator[];
  evidence: { category: string; text: string }[];
  summary: string;
  recommendations: string[];
  verification_steps: string[];
  url_structure: URLStructure;
};

export type PhishingScanSummary = Pick<
  PhishingScanResult,
  "scan_id" | "url" | "risk_level" | "risk_score" | "created_at"
>;

export function phishingRiskLabel(level: string): string {
  return `${level.charAt(0).toUpperCase()}${level.slice(1)} risk`;
}

export function formatPhishingDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}