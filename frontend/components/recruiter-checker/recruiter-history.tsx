"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, FileClock, LoaderCircle, Trash2, UserRoundCheck } from "lucide-react";

import { formatRecruiterDate, RecruiterCheckSummary, recruiterRiskLabel } from "@/lib/recruiter";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

export function RecruiterHistory({ initialChecks }: { initialChecks: RecruiterCheckSummary[] }) {
  const [checks, setChecks] = useState(initialChecks);
  const [riskFilter, setRiskFilter] = useState("all");
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const ready = useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);
  const visibleChecks = riskFilter === "all" ? checks : checks.filter((check) => check.risk_level === riskFilter);

  async function deleteCheck(checkId: number) {
    if (!window.confirm("Delete this saved recruiter check? This cannot be undone.")) return;
    setError("");
    setPendingId(checkId);
    try {
      const response = await fetch(`/api/recruiters/${checkId}`, { method: "DELETE" });
      if (!response.ok) {
        setError(response.status === 404 ? "Check not found." : "Unable to delete this check right now.");
        return;
      }
      setChecks((current) => current.filter((check) => check.check_id !== checkId));
    } catch {
      setError("Unable to delete this check right now.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark recruiter-heading-mark"><FileClock size={20} aria-hidden="true"/></div><div><p className="eyebrow">YOUR SAVED CHECKS</p><h2>Recruiter check history</h2><p>Review saved verification results. Contact details are omitted from this list.</p></div><Link className="scanner-history-link" href="/recruiter-checker"><UserRoundCheck size={15} aria-hidden="true"/>New check</Link></header>
      <section className="glass-panel history-panel" aria-labelledby="recruiter-history-heading"><div className="panel-heading"><div><p className="eyebrow">PRIVATE TO YOUR ACCOUNT</p><h3 id="recruiter-history-heading">Saved recruiter reviews</h3></div><div className="history-controls">{checks.length>0&&<label className="history-filter"><span>Risk</span><select aria-label="Filter by risk level" disabled={!ready} value={riskFilter} onChange={(event)=>setRiskFilter(event.target.value)}><option value="all">All levels</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>}<span className="history-count">{visibleChecks.length}{riskFilter!=="all"?` of ${checks.length}`:""} {visibleChecks.length===1?"check":"checks"}</span></div></div>
        {error&&<p className="scanner-error history-error" role="alert">{error}</p>}
        {checks.length===0?<div className="history-empty"><span><FileClock size={21} aria-hidden="true"/></span><h3>No recruiter checks yet</h3><p>Saved recruiter and company reviews will appear here.</p><Link className="primary-action" href="/recruiter-checker">Check a recruiter<ArrowRight size={15} aria-hidden="true"/></Link></div>:visibleChecks.length===0?<div className="history-empty"><h3>No checks match this risk level</h3><button className="secondary-action" type="button" onClick={()=>setRiskFilter("all")}>Clear filter</button></div>:<div className="history-table-wrap"><table className="history-table"><thead><tr><th>DATE</th><th>RECRUITER</th><th>COMPANY</th><th>RISK</th><th>SCORE</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{visibleChecks.map((check)=><tr key={check.check_id}><td>{formatRecruiterDate(check.created_at)}</td><td>{check.recruiter_name||"Not provided"}</td><td>{check.company||"Not provided"}</td><td><span className={`risk-tag risk-tag--${check.risk_level}`}>{recruiterRiskLabel(check.risk_level)}</span></td><td>{check.risk_score} / 100</td><td className="history-actions"><Link href={`/recruiter-checker/history/${check.check_id}`} aria-label={`Open recruiter check ${check.check_id}`}>View<ArrowRight size={13} aria-hidden="true"/></Link><button type="button" onClick={()=>deleteCheck(check.check_id)} disabled={!ready || pendingId!==null} aria-label={`Delete recruiter check ${check.check_id}`}>{pendingId===check.check_id?<LoaderCircle className="spin" size={15} aria-hidden="true"/>:<Trash2 size={15} aria-hidden="true"/>}</button></td></tr>)}</tbody></table></div>}
      </section>
    </main>
  );
}