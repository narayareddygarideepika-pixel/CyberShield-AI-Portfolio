import { ArrowRight, BrainCircuit, Sparkles } from "lucide-react";
import Link from "next/link";

import { DashboardSummary } from "@/lib/dashboard";

export function SecurityInsights({ summary }: { summary: DashboardSummary }) {
  return (
    <section className="glass-panel insight-panel" aria-labelledby="insights-heading">
      <div className="panel-heading"><div><p className="eyebrow">PERSONALIZED GUIDANCE</p><h2 id="insights-heading">AI security insights</h2></div><BrainCircuit size={18} aria-hidden="true" /></div>
      {summary.security_insights.length > 0 ? (
        <ul className="insight-list">{summary.security_insights.map((insight) => <li key={insight}><Sparkles size={15} aria-hidden="true" />{insight}</li>)}</ul>
      ) : (
        <div className="insight-empty"><span className="insight-symbol"><Sparkles size={18} aria-hidden="true" /></span><p>Your AI security insights will appear after you complete your first scan.</p><Link href="/job-offer-scanner">Explore a security check<ArrowRight size={14} aria-hidden="true" /></Link></div>
      )}
    </section>
  );
}