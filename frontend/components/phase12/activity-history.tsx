import Link from "next/link";
import { Activity, ArrowUpRight } from "lucide-react";

import { ActivityEntry } from "@/lib/activity";
import { formatDate } from "@/lib/dashboard";

export function ActivityHistory({ entries }: { entries: ActivityEntry[] }) {
  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><Activity size={20} aria-hidden="true" /></div><div><p className="eyebrow">YOUR SECURITY RECORD</p><h2>Activity history</h2><p>Checks and alerts recorded in your account.</p></div></header>
      <section className="glass-panel history-panel" aria-labelledby="activity-history-heading">
        <div className="panel-heading"><div><p className="eyebrow">PRIVATE TO YOUR ACCOUNT</p><h3 id="activity-history-heading">Recent activity</h3></div><span className="history-count">{entries.length} {entries.length === 1 ? "entry" : "entries"}</span></div>
        {entries.length === 0 ? <div className="history-empty"><span><Activity size={21} aria-hidden="true" /></span><h3>No activity yet</h3><p>Your security checks and alerts will appear here.</p></div> : (
          <ol className="activity-list">
            {entries.map((entry) => (
              <li className="activity-item" key={entry.id}>
                <span className={`risk-dot risk-dot--${entry.risk_level.toLowerCase()}`} aria-hidden="true" />
                <div className="activity-copy"><b>{entry.title}</b><p>{entry.summary}</p><small>{entry.activity_type.replaceAll("_", " ")} · {formatDate(entry.created_at)}</small></div>
                <Link href={entry.href} aria-label={`Open ${entry.title}`}>Open<ArrowUpRight size={14} aria-hidden="true" /></Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}