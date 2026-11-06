"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, BadgeAlert, BriefcaseBusiness, Check, CircleAlert, Globe2, KeyRound, Link2, ShieldAlert, ShieldCheck, Smartphone, UserRoundCheck } from "lucide-react";

import { RecruiterCheckResult, recruiterRiskLabel } from "@/lib/recruiter";

const indicatorIcons = {
  recruiter_identity: UserRoundCheck,
  company_information: BriefcaseBusiness,
  email_domain_mismatch: Globe2,
  company_domain_mismatch: Globe2,
  payment_request: BadgeAlert,
  suspicious_payment_method: BadgeAlert,
  sensitive_information: KeyRound,
  informal_channel: Smartphone,
  suspicious_link: Link2,
  urgency_pressure: CircleAlert,
} as const;

export function RecruiterResultPanel({ result, onCheckAnother }: { result: RecruiterCheckResult; onCheckAnother?: () => void }) {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const score = Math.max(0, Math.min(100, result.risk_score));

  function toggleStep(index: number) {
    setCheckedSteps((current) => current.includes(index) ? current.filter((step) => step !== index) : [...current, index]);
  }

  return (
    <section className="scan-result recruiter-result" aria-labelledby="recruiter-analysis-heading">
      <div className="glass-panel result-summary-panel">
        <div className="result-header"><div><p className="eyebrow">SAVED RECRUITER CHECK · #{result.check_id}</p><h2 id="recruiter-analysis-heading">Recruiter verification review</h2></div><span className="result-saved"><ShieldCheck size={15} aria-hidden="true" />Saved to your account</span></div>
        <div className="result-hero"><div className={`result-score-ring result-score-ring--${result.risk_level}`} style={{ "--risk-angle": `${score * 3.6}deg` } as React.CSSProperties}><div className="result-score-center"><span>RISK SCORE</span><strong>{score}<small>/100</small></strong></div></div><div className="result-level-copy"><span className={`result-risk-label result-risk-label--${result.risk_level}`}>{recruiterRiskLabel(result.risk_level)}</span><p>{result.summary}</p><small>This review cannot verify a person&apos;s identity or label someone fraudulent.</small></div></div>
        {(result.recruiter_name || result.company) && <div className="recruiter-reviewed-details">{result.recruiter_name && <span><small>RECRUITER</small><b>{result.recruiter_name}</b></span>}{result.company && <span><small>COMPANY</small><b>{result.company}</b></span>}</div>}
      </div>

      <div className="result-detail-grid">
        <section className="glass-panel result-detail-panel" aria-labelledby="recruiter-indicators-heading"><div className="panel-heading"><div><p className="eyebrow">WHAT STOOD OUT</p><h3 id="recruiter-indicators-heading">Verification indicators</h3></div><ShieldAlert size={18} aria-hidden="true" /></div>
          {result.indicators.length === 0 ? <div className="result-no-indicators"><span><ShieldCheck size={18} aria-hidden="true" /></span><p>No specific verification warning patterns were detected. This does not confirm the identity or legitimacy of the recruiter.</p></div> : <div className="indicator-list">{result.indicators.map((indicator,index)=>{const Icon=indicatorIcons[indicator.category as keyof typeof indicatorIcons]||ShieldAlert;return <article className="indicator-item" key={`${indicator.category}-${index}`}><div className={`indicator-icon indicator-icon--${indicator.severity}`}><Icon size={16} aria-hidden="true" /></div><div className="indicator-copy"><div className="indicator-title-row"><h4>{indicator.title}</h4><span className={`risk-tag risk-tag--${indicator.severity}`}>{indicator.severity}</span></div><p>{indicator.explanation}</p>{indicator.evidence.length>0&&<div className="evidence-list"><span>SUPPLIED DETAILS</span>{indicator.evidence.map((item,evidenceIndex)=><blockquote key={`${item}-${evidenceIndex}`}>{item}</blockquote>)}</div>}</div></article>;})}</div>}
        </section>
        <aside className="result-side-stack">
          <section className="glass-panel recommendation-panel" aria-labelledby="recruiter-recommendations-heading"><div className="panel-heading"><div><p className="eyebrow">NEXT STEPS</p><h3 id="recruiter-recommendations-heading">Recommended checks</h3></div><ArrowRight size={17} aria-hidden="true" /></div><ul className="recommendation-list">{result.recommendations.map((item,index)=><li key={`${index}-${item}`}><span><Check size={12} aria-hidden="true" /></span>{item}</li>)}</ul></section>
          <section className="glass-panel verification-panel" aria-labelledby="recruiter-checklist-heading"><div className="panel-heading"><div><p className="eyebrow">INDEPENDENT REVIEW</p><h3 id="recruiter-checklist-heading">Before you proceed</h3></div><UserRoundCheck size={17} aria-hidden="true" /></div><p className="verification-intro">Nothing is marked verified automatically.</p><div className="verification-list">{result.verification_steps.map((step,index)=><label className="verification-item" key={step}><input type="checkbox" checked={checkedSteps.includes(index)} onChange={()=>toggleStep(index)}/><span className="custom-checkbox" aria-hidden="true">{checkedSteps.includes(index)&&<Check size={12}/>}</span><span>{step}</span></label>)}</div></section>
        </aside>
      </div>

      <div className="result-actions">{onCheckAnother?<button className="secondary-action" type="button" onClick={onCheckAnother}><ArrowLeft size={15} aria-hidden="true"/>Check another recruiter</button>:<Link className="secondary-action" href="/recruiter-checker"><ArrowLeft size={15} aria-hidden="true"/>Check another recruiter</Link>}<Link className="secondary-action" href="/recruiter-checker/history">View check history</Link><Link className="primary-action" href="/dashboard">Back to Command Center<ArrowRight size={15} aria-hidden="true"/></Link></div>
    </section>
  );
}