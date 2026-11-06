import Link from "next/link";
import { ArrowUpRight, Bell, CircleAlert } from "lucide-react";

import { DashboardAlert, formatDate } from "@/lib/dashboard";
import { EmptyState } from "@/components/dashboard/empty-state";

export function RecentAlerts({ alerts }: { alerts: DashboardAlert[] }) {
  return (
    <section className="glass-panel feed-panel" aria-labelledby="alerts-heading">
      <div className="panel-heading"><div><p className="eyebrow">PERSONAL NOTIFICATIONS</p><h2 id="alerts-heading">Recent alerts</h2></div><Link className="panel-link" href="/alerts">View all<ArrowUpRight size={14} aria-hidden="true" /></Link></div>
      {alerts.length === 0 ? (
        <EmptyState icon={Bell} title="No security alerts yet" description="Important security alerts will appear here when your account has them." />
      ) : (
        <ul className="alert-list">
          {alerts.map((alert) => (
            <li className="alert-row" key={alert.id}>
              <span className={`alert-indicator alert-indicator--${alert.risk_level.toLowerCase()}`}><CircleAlert size={16} aria-hidden="true" /></span>
              <span className="alert-copy"><b>{alert.title}</b><small>{alert.alert_type} · {formatDate(alert.created_at)}</small></span>
              <span className={`risk-tag risk-tag--${alert.risk_level.toLowerCase()}`}>{alert.risk_level}</span>
              {!alert.is_read && <span className="unread-dot" aria-label="Unread" />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}