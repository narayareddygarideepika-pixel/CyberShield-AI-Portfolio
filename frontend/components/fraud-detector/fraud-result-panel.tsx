"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeAlert,
  BriefcaseBusiness,
  Check,
  CircleAlert,
  CreditCard,
  KeyRound,
  Link2,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
} from "lucide-react";

import { FraudScanResult, fraudRiskLabel } from "@/lib/fraud";

const indicatorIcons = {
  payment_request: CreditCard,
  suspicious_payment_method: BadgeAlert,
  guaranteed_employment: BriefcaseBusiness,
  unrealistic_income: TriangleAlert,
  urgency_pressure: CircleAlert,
  sensitive_information: KeyRound,
  informal_channel: Smartphone,
  software_or_remote_access: LockKeyhole,
  suspicious_link: Link2,
  vague_offer: ShieldAlert,
} as const;

export function FraudResultPanel({ result, onScanAnother }: { result: FraudScanResult; onScanAnother?: () => void }) {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const score = Math.max(0, Math.min(100, result.risk_score));

  function toggleStep(index: number) {
    setCheckedSteps((current) => current.includes(index)
      ? current.filter((step) => step !== index)
      : [...current, index]);
  }

  return (
    <section className="scan-result fraud-result" aria-labelledby="fraud-analysis-heading">
      <div className="glass-panel result-summary-panel">
        <div className="result-header"><div><p className="eyebrow">SAVED MESSAGE ANALYSIS · #{result.scan_id}</p><h2 id="fraud-analysis-heading">Fraud analysis</h2></div><span className="result-saved"><ShieldCheck size={15} aria-hidden="true" />Saved to your account</span></div>
        <div className="result-hero">
          <div className={`result-score-ring result-score-ring--${result.risk_level}`} style={{ "--risk-angle": `${score * 3.6}deg` } as React.CSSProperties}><div className="result-score-center"><span>RISK SCORE</span><strong>{score}<small>/100</small></strong></div></div>
          <div className="result-level-copy"><span className={`result-risk-label result-risk-label--${result.risk_level}`}>{fraudRiskLabel(result.risk_level)}</span><p>{result.summary}</p><small>Rule-based text analysis · not a determination that a person is fraudulent</small></div>
        </div>
      </div>

      <div className="result-detail-grid">
        <section className="glass-panel result-detail-panel" aria-labelledby="fraud-indicators-heading">
          <div className="panel-heading"><div><p className="eyebrow">WHAT STOOD OUT</p><h3 id="fraud-indicators-heading">Suspicious indicators</h3></div><ShieldAlert size={18} aria-hidden="true" /></div>
          {result.indicators.length === 0 ? (
            <div className="result-no-indicators"><span><ShieldCheck size={18} aria-hidden="true" /></span><p>No specific suspicious patterns were detected. This does not verify the offer or sender.</p></div>
          ) : (
            <div className="indicator-list">{result.indicators.map((indicator, index) => {
              const Icon = indicatorIcons[indicator.category as keyof typeof indicatorIcons] || ShieldAlert;
              return <article className="indicator-item" key={`${indicator.category}-${index}`}><div className={`indicator-icon indicator-icon--${indicator.severity}`}><Icon size={16} aria-hidden="true" /></div><div className="indicator-copy"><div className="indicator-title-row"><h4>{indicator.title}</h4><span className={`risk-tag risk-tag--${indicator.severity}`}>{indicator.severity}</span></div><p>{indicator.explanation}</p>{indicator.evidence.length > 0 && <div className="evidence-list"><span>EVIDENCE FROM THE MESSAGE</span>{indicator.evidence.map((quote, evidenceIndex) => <blockquote key={`${quote}-${evidenceIndex}`}>{quote}</blockquote>)}</div>}</div></article>;
            })}</div>
          )}
        </section>
        <aside className="result-side-stack">
          <section className="glass-panel recommendation-panel" aria-labelledby="fraud-recommendations-heading"><div className="panel-heading"><div><p className="eyebrow">NEXT STEPS</p><h3 id="fraud-recommendations-heading">Recommended actions</h3></div><ArrowRight size={17} aria-hidden="true" /></div><ul className="recommendation-list">{result.recommendations.map((item, index) => <li key={`${index}-${item}`}><span><Check size={12} aria-hidden="true" /></span>{item}</li>)}</ul></section>
          <section className="glass-panel verification-panel" aria-labelledby="fraud-verification-heading"><div className="panel-heading"><div><p className="eyebrow">INDEPENDENT CHECKS</p><h3 id="fraud-verification-heading">Before you proceed</h3></div><LockKeyhole size={17} aria-hidden="true" /></div><p className="verification-intro">Nothing is marked verified automatically.</p><div className="verification-list">{result.verification_steps.map((step, index) => <label className="verification-item" key={step}><input type="checkbox" checked={checkedSteps.includes(index)} onChange={() => toggleStep(index)} /><span className="custom-checkbox" aria-hidden="true">{checkedSteps.includes(index) && <Check size={12} />}</span><span>{step}</span></label>)}</div></section>
        </aside>
      </div>

      <div className="result-actions">{onScanAnother ? <button className="secondary-action" type="button" onClick={onScanAnother}><ArrowLeft size={15} aria-hidden="true" />Analyze another message</button> : <Link className="secondary-action" href="/fraud-detector"><ArrowLeft size={15} aria-hidden="true" />Analyze another message</Link>}<Link className="secondary-action" href="/fraud-detector/history">View scan history</Link><Link className="primary-action" href="/dashboard">Back to Command Center<ArrowRight size={15} aria-hidden="true" /></Link></div>
    </section>
  );
}