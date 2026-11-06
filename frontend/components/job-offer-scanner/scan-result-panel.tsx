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
  UserRoundCheck,
} from "lucide-react";

import { JobOfferScanResult, riskLabel } from "@/lib/job-offers";

const indicatorIcons = {
  payment_request: CreditCard,
  guaranteed_employment: BadgeAlert,
  unrealistic_offer: TriangleAlert,
  urgency_pressure: CircleAlert,
  sensitive_information: KeyRound,
  communication_channel: Smartphone,
  company_information: BriefcaseBusiness,
  link_structure: Link2,
  software_installation: LockKeyhole,
} as const;

export function ScanResultPanel({
  result,
  onScanAnother,
}: {
  result: JobOfferScanResult;
  onScanAnother?: () => void;
}) {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const score = Math.max(0, Math.min(100, result.risk_score));

  function toggleStep(index: number) {
    setCheckedSteps((current) => current.includes(index)
      ? current.filter((step) => step !== index)
      : [...current, index]);
  }

  return (
    <section className="scan-result" aria-labelledby="analysis-heading">
      <div className="glass-panel result-summary-panel">
        <div className="result-header">
          <div><p className="eyebrow">SAVED ANALYSIS · #{result.scan_id}</p><h2 id="analysis-heading">Security analysis</h2></div>
          <span className="result-saved"><ShieldCheck size={15} aria-hidden="true" />Saved to your account</span>
        </div>
        <div className="result-hero">
          <div className={`result-score-ring result-score-ring--${result.risk_level}`} style={{ "--risk-angle": `${score * 3.6}deg` } as React.CSSProperties}>
            <div className="result-score-center"><span>RISK SCORE</span><strong>{score}<small>/100</small></strong></div>
          </div>
          <div className="result-level-copy">
            <span className={`result-risk-label result-risk-label--${result.risk_level}`}>{riskLabel(result.risk_level)}</span>
            <p>{result.summary}</p>
            <small>Automated text analysis · not a determination of legitimacy</small>
          </div>
        </div>
      </div>

      <div className="result-detail-grid">
        <section className="glass-panel result-detail-panel" aria-labelledby="indicators-heading">
          <div className="panel-heading"><div><p className="eyebrow">WHAT STOOD OUT</p><h3 id="indicators-heading">Why this was flagged</h3></div><ShieldAlert size={18} aria-hidden="true" /></div>
          {result.indicators.length === 0 ? (
            <div className="result-no-indicators"><span><ShieldCheck size={18} aria-hidden="true" /></span><p>No specific warning patterns were detected in this text. This does not verify the company or offer.</p></div>
          ) : (
            <div className="indicator-list">
              {result.indicators.map((indicator, index) => {
                const Icon = indicatorIcons[indicator.category as keyof typeof indicatorIcons] || ShieldAlert;
                return (
                  <article className="indicator-item" key={`${indicator.category}-${index}`}>
                    <div className={`indicator-icon indicator-icon--${indicator.severity}`}><Icon size={16} aria-hidden="true" /></div>
                    <div className="indicator-copy">
                      <div className="indicator-title-row"><h4>{indicator.title}</h4><span className={`risk-tag risk-tag--${indicator.severity}`}>{indicator.severity}</span></div>
                      <p>{indicator.explanation}</p>
                      {indicator.evidence.length > 0 && (
                        <div className="evidence-list"><span>EVIDENCE FROM YOUR MESSAGE</span>{indicator.evidence.map((evidence, evidenceIndex) => <blockquote key={`${evidence}-${evidenceIndex}`}>{evidence}</blockquote>)}</div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="result-side-stack">
          <section className="glass-panel recommendation-panel" aria-labelledby="recommendations-heading">
            <div className="panel-heading"><div><p className="eyebrow">NEXT STEPS</p><h3 id="recommendations-heading">Recommended actions</h3></div><ArrowRight size={17} aria-hidden="true" /></div>
            <ul className="recommendation-list">{result.recommendations.map((recommendation, index) => <li key={`${index}-${recommendation}`}><span><Check size={12} aria-hidden="true" /></span>{recommendation}</li>)}</ul>
          </section>
          <section className="glass-panel verification-panel" aria-labelledby="verification-heading">
            <div className="panel-heading"><div><p className="eyebrow">INDEPENDENT CHECKS</p><h3 id="verification-heading">Before you proceed</h3></div><UserRoundCheck size={17} aria-hidden="true" /></div>
            <p className="verification-intro">Use this as a checklist. Nothing is marked verified automatically.</p>
            <div className="verification-list">
              {result.verification_steps.map((step, index) => (
                <label className="verification-item" key={step}>
                  <input type="checkbox" checked={checkedSteps.includes(index)} onChange={() => toggleStep(index)} />
                  <span className="custom-checkbox" aria-hidden="true">{checkedSteps.includes(index) && <Check size={12} />}</span>
                  <span>{step}</span>
                </label>
              ))}
            </div>
          </section>
        </aside>
      </div>

      <div className="result-actions">
        {onScanAnother ? (
          <button className="secondary-action" type="button" onClick={onScanAnother}><ArrowLeft size={15} aria-hidden="true" />Scan another offer</button>
        ) : (
          <Link className="secondary-action" href="/job-offer-scanner"><ArrowLeft size={15} aria-hidden="true" />Scan another offer</Link>
        )}
        <Link className="secondary-action" href="/job-offer-scanner/history">View scan history</Link>
        <Link className="primary-action" href="/dashboard">Back to Command Center<ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}