import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { DashboardSummary, formatDate, formatScanType, protectionScoreLabel } from "@/lib/dashboard";

export function SecurityCenter({ summary }: { summary: DashboardSummary }) {
  const score = protectionScoreLabel(summary.protection_score);
  const status = summary.protection_status === "needs_attention" ? "Review needed" : summary.protection_status === "protected" ? "No high-risk activity" : "Ready for your first check";
  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><ShieldCheck size={20} aria-hidden="true" /></div><div><p className="eyebrow">PERSONAL PROTECTION</p><h2>Security Center</h2><p>Recent security checks and account alerts, gathered from your existing scans.</p></div></header>
      <section className="security-center-summary glass-panel"><div><p className="eyebrow">CURRENT STATUS</p><h3>{status}</h3><p>{summary.total_scans} checks recorded across your account.</p></div><div className="security-center-score"><span>PROTECTION SCORE</span><strong>{score === "Not enough data" ? "--" : score}<small>/ 100</small></strong></div></section>
      <section className="security-center-grid" aria-label="Security overview">
        <div className="glass-panel history-panel"><p className="eyebrow">RISK DISTRIBUTION</p><h3>Scan results</h3><dl className="security-counts">{Object.entries(summary.risk_distribution).map(([level, count]) => <div key={level}><dt>{level}</dt><dd>{count}</dd></div>)}</dl></div>
        <div className="glass-panel history-panel"><p className="eyebrow">NEXT STEPS</p><h3>Run a check</h3><div className="security-tool-links"><Link href="/job-offer-scanner">Job offer review<ArrowRight size={14} aria-hidden="true" /></Link><Link href="/phishing-scanner">Link review<ArrowRight size={14} aria-hidden="true" /></Link><Link href="/fraud-detector">Message review<ArrowRight size={14} aria-hidden="true" /></Link><Link href="/recruiter-checker">Recruiter review<ArrowRight size={14} aria-hidden="true" /></Link></div></div>
      </section>
      <section className="glass-panel history-panel security-recent-panel"><div className="panel-heading"><div><p className="eyebrow">ACCOUNT ACTIVITY</p><h3>Recent checks</h3></div><Link className="panel-link" href="/activity-history">Full history<ArrowRight size={14} aria-hidden="true" /></Link></div>{summary.recent_scans.length ? <ul className="security-recent-list">{summary.recent_scans.map((scan,index)=><li key={`${scan.scan_type}-${scan.created_at}-${index}`}><span>{formatScanType(scan.scan_type)}</span><span className={`risk-tag risk-tag--${scan.risk_level.toLowerCase()}`}>{scan.risk_level}</span><time>{formatDate(scan.created_at)}</time></li>)}</ul> : <p className="scanner-intro">Your checks will appear here after you use a security tool.</p>}</section>
    </main>
  );
}