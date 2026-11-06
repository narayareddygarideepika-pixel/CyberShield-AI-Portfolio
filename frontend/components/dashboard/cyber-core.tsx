import Link from "next/link";
import {
  BadgeAlert,
  BrainCircuit,
  BriefcaseBusiness,
  KeyRound,
  Link2,
  LockKeyhole,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";

import { DashboardSummary, protectionScoreLabel } from "@/lib/dashboard";

const coreLinks = [
  { label: "Job offer", href: "/job-offer-scanner", icon: BriefcaseBusiness, position: "job" },
  { label: "Phishing", href: "/phishing-scanner", icon: Link2, position: "phishing" },
  { label: "Fraud", href: "/fraud-detector", icon: BadgeAlert, position: "fraud" },
  { label: "Recruiter", href: "/recruiter-checker", icon: UserRoundCheck, position: "recruiter" },
  { label: "Password", href: "/password-analyzer", icon: KeyRound, position: "password" },
  { label: "Privacy", href: "/privacy-checker", icon: LockKeyhole, position: "privacy" },
];

export function CyberCore({ summary }: { summary: DashboardSummary }) {
  const score = protectionScoreLabel(summary.protection_score);
  const scorePercent = summary.protection_score === null ? 0 : Math.max(0, Math.min(100, summary.protection_score));

  return (
    <section className="glass-panel core-panel" aria-labelledby="core-heading">
      <div className="panel-heading core-panel-heading">
        <div><p className="eyebrow">ANALYSIS NETWORK</p><h2 id="core-heading">CyberShield AI Core</h2></div>
        <span className="live-state"><span /> PERSONAL</span>
      </div>
      <div className="core-stage">
        <svg className="core-connections" viewBox="0 0 700 390" preserveAspectRatio="none" aria-hidden="true">
          <path d="M350 194 L130 54 M350 194 L570 54 M350 194 L112 194 M350 194 L588 194 M350 194 L130 334 M350 194 L570 334" />
          <circle cx="350" cy="194" r="119" />
        </svg>
        {coreLinks.map(({ label, href, icon: Icon, position }) => (
          <Link key={label} href={href} className={`core-link core-link--${position}`}>
            <span className="core-link-icon"><Icon size={17} aria-hidden="true" /></span>
            <span><b>{label}</b><small>OPEN CHECK</small></span>
          </Link>
        ))}
        <div className="core-orb" style={{ "--score-angle": `${scorePercent * 3.6}deg` } as React.CSSProperties}>
          <div className="core-orbit core-orbit--one" />
          <div className="core-orbit core-orbit--two" />
          <div className="core-center">
            <span className="core-mark"><ShieldCheck size={28} aria-hidden="true" /><BrainCircuit className="core-brain" size={15} aria-hidden="true" /></span>
            <span className="core-score-label">PROTECTION SCORE</span>
            <strong>{score === "Not enough data" ? "--" : score}<small>{score === "Not enough data" ? "/ 100" : "/ 100"}</small></strong>
            <span className="core-score-state">{score === "Not enough data" ? score : "Based on your scans"}</span>
          </div>
          <span className="core-node core-node--a" /><span className="core-node core-node--b" />
          <span className="core-node core-node--c" /><span className="core-node core-node--d" />
        </div>
      </div>
      <div className="core-footer"><span><span className="core-footer-dot" />PRIVATE ANALYSIS SPACE</span><span>{summary.total_scans} checks recorded</span></div>
    </section>
  );
}