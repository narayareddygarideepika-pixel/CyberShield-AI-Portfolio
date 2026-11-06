import { BadgeAlert, BriefcaseBusiness, ShieldAlert, Siren } from "lucide-react";

import { DashboardSummary, DashboardUser } from "@/lib/dashboard";
import { CyberCore } from "@/components/dashboard/cyber-core";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { RecentAlerts } from "@/components/dashboard/recent-alerts";
import { RecentScans } from "@/components/dashboard/recent-scans";
import { RiskOverview } from "@/components/dashboard/risk-overview";
import { ScanActivity } from "@/components/dashboard/scan-activity";
import { SecurityInsights } from "@/components/dashboard/security-insights";
import { SecurityStatCard } from "@/components/dashboard/security-stat-card";
import { WelcomeSection } from "@/components/dashboard/welcome-section";

export function CommandCenter({ user, summary }: { user: DashboardUser; summary: DashboardSummary }) {
  return (
    <DashboardShell user={user}>
      <main className="dashboard-content">
        <WelcomeSection user={user} summary={summary} />
        <section className="stats-grid" aria-label="Job offer security metrics">
          <SecurityStatCard title="Job offers checked" value={summary.total_job_offers} detail="all-time checks" icon={BriefcaseBusiness} tone="blue" />
          <SecurityStatCard title="Suspicious offers" value={summary.suspicious_offers} detail="medium risk or above" icon={BadgeAlert} tone="amber" />
          <SecurityStatCard title="High-risk offers" value={summary.high_risk_offers} detail="review carefully" icon={ShieldAlert} tone="red" />
          <SecurityStatCard title="Critical-risk offers" value={summary.critical_risk_offers} detail="urgent attention" icon={Siren} tone="cyan" />
        </section>

        <div className="overview-grid">
          <CyberCore summary={summary} />
          <div className="overview-side">
            <RiskOverview distribution={summary.risk_distribution} />
            <ScanActivity scans={summary.recent_scans} />
          </div>
        </div>

        <QuickActions />

        <div className="feed-grid">
          <RecentAlerts alerts={summary.recent_alerts} />
          <SecurityInsights summary={summary} />
        </div>

        <RecentScans scans={summary.recent_scans} />
        <footer className="dashboard-footer"><span>CYBERSHIELD AI</span><span>Personal career-safety workspace</span></footer>
      </main>
    </DashboardShell>
  );
}