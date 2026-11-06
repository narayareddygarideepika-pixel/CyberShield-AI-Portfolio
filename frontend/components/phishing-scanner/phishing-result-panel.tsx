"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  CircleAlert,
  Code2,
  Globe2,
  KeyRound,
  Link2,
  LockKeyhole,
  Network,
  ShieldAlert,
  ShieldCheck,
  Unplug,
} from "lucide-react";

import { PhishingScanResult, phishingRiskLabel } from "@/lib/phishing";

const indicatorIcons = {
  insecure_transport: Unplug,
  ip_hostname: Network,
  lookalike_domain: ShieldAlert,
  excessive_subdomains: Network,
  punycode_domain: Globe2,
  unusual_hostname: CircleAlert,
  suspicious_hyphenation: Link2,
  url_shortener: Link2,
  unusual_port: Network,
  userinfo: AtSign,
  long_url: Link2,
  suspicious_query: KeyRound,
  encoded_components: Code2,
  sensitive_path: LockKeyhole,
} as const;

export function PhishingResultPanel({
  result,
  onScanAnother,
}: {
  result: PhishingScanResult;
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
    <section className="scan-result phishing-result" aria-labelledby="phishing-analysis-heading">
      <div className="glass-panel result-summary-panel">
        <div className="result-header">
          <div><p className="eyebrow">SAVED URL ANALYSIS · #{result.scan_id}</p><h2 id="phishing-analysis-heading">Phishing analysis</h2></div>
          <span className="result-saved"><ShieldCheck size={15} aria-hidden="true" />Saved to your account</span>
        </div>
        <div className="result-hero phishing-result-hero">
          <div className={`result-score-ring result-score-ring--${result.risk_level}`} style={{ "--risk-angle": `${score * 3.6}deg` } as React.CSSProperties}>
            <div className="result-score-center"><span>RISK SCORE</span><strong>{score}<small>/100</small></strong></div>
          </div>
          <div className="result-level-copy">
            <span className={`result-risk-label result-risk-label--${result.risk_level}`}>{phishingRiskLabel(result.risk_level)}</span>
            <p>{result.summary}</p>
            <small>Static URL analysis · the destination was not opened or verified</small>
          </div>
        </div>
        <div className="phishing-inspected-url"><span>ANALYZED URL · SENSITIVE PARAMETER VALUES REDACTED</span><code>{result.url}</code></div>
      </div>

      <div className="phishing-structure glass-panel" aria-labelledby="url-structure-heading">
        <div className="panel-heading"><div><p className="eyebrow">STATIC PARSE</p><h3 id="url-structure-heading">URL structure</h3></div><Network size={18} aria-hidden="true" /></div>
        <dl className="url-structure-grid">
          <div><dt>Protocol</dt><dd>{result.url_structure.scheme.toUpperCase()}{result.url_structure.scheme === "https" ? <span className="structure-positive">Encrypted transport</span> : <span className="structure-warning">Unencrypted</span>}</dd></div>
          <div><dt>Hostname</dt><dd className="structure-host">{result.url_structure.hostname}</dd></div>
          <div><dt>Port</dt><dd>{result.url_structure.port ?? "Default"}</dd></div>
          <div><dt>Subdomains</dt><dd>{result.url_structure.subdomain_count}</dd></div>
          <div><dt>Path</dt><dd className="structure-path">{result.url_structure.path || "/"}</dd></div>
          <div><dt>Query parameters</dt><dd>{result.url_structure.query_parameter_count}{result.url_structure.query_values_redacted && <span className="structure-warning">Sensitive values redacted</span>}</dd></div>
          {result.url_structure.userinfo_removed && <div><dt>URL credentials</dt><dd><span className="structure-warning">User information removed</span></dd></div>}
        </dl>
        <p className="structure-note">This is a structural parse only. CyberShield AI did not resolve, request, open, or follow this URL.</p>
      </div>

      <div className="result-detail-grid">
        <section className="glass-panel result-detail-panel" aria-labelledby="phishing-indicators-heading">
          <div className="panel-heading"><div><p className="eyebrow">WHAT STOOD OUT</p><h3 id="phishing-indicators-heading">Detected indicators</h3></div><ShieldAlert size={18} aria-hidden="true" /></div>
          {result.indicators.length === 0 ? (
            <div className="result-no-indicators"><span><ShieldCheck size={18} aria-hidden="true" /></span><p>No structural warning patterns were detected. This does not verify the destination or its owner.</p></div>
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
                      {indicator.evidence.length > 0 && <div className="evidence-list"><span>STRUCTURAL EVIDENCE</span>{indicator.evidence.map((item, evidenceIndex) => <blockquote key={`${item}-${evidenceIndex}`}>{item}</blockquote>)}</div>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="result-side-stack">
          <section className="glass-panel recommendation-panel" aria-labelledby="phishing-recommendations-heading">
            <div className="panel-heading"><div><p className="eyebrow">NEXT STEPS</p><h3 id="phishing-recommendations-heading">Recommendations</h3></div><ArrowRight size={17} aria-hidden="true" /></div>
            <ul className="recommendation-list">{result.recommendations.map((recommendation, index) => <li key={`${index}-${recommendation}`}><span><Check size={12} aria-hidden="true" /></span>{recommendation}</li>)}</ul>
          </section>
          <section className="glass-panel verification-panel" aria-labelledby="phishing-verification-heading">
            <div className="panel-heading"><div><p className="eyebrow">INDEPENDENT CHECKS</p><h3 id="phishing-verification-heading">Before you proceed</h3></div><LockKeyhole size={17} aria-hidden="true" /></div>
            <p className="verification-intro">Nothing is marked verified automatically.</p>
            <div className="verification-list">{result.verification_steps.map((step, index) => <label className="verification-item" key={step}><input type="checkbox" checked={checkedSteps.includes(index)} onChange={() => toggleStep(index)} /><span className="custom-checkbox" aria-hidden="true">{checkedSteps.includes(index) && <Check size={12} />}</span><span>{step}</span></label>)}</div>
          </section>
        </aside>
      </div>

      <div className="result-actions">
        {onScanAnother ? (
          <button className="secondary-action" type="button" onClick={onScanAnother}><ArrowLeft size={15} aria-hidden="true" />Analyze another URL</button>
        ) : (
          <Link className="secondary-action" href="/phishing-scanner"><ArrowLeft size={15} aria-hidden="true" />Analyze another URL</Link>
        )}
        <Link className="secondary-action" href="/phishing-scanner/history">View scan history</Link>
        <Link className="primary-action" href="/dashboard">Back to Command Center<ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}