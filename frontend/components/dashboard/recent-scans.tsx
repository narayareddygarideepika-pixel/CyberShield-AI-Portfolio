import Link from "next/link";
import { ArrowUpRight, Clock3, ScanSearch } from "lucide-react";

import { DashboardScan, formatDate, formatScanType } from "@/lib/dashboard";
import { EmptyState } from "@/components/dashboard/empty-state";

export function RecentScans({ scans }: { scans: DashboardScan[] }) {
  return (
    <section className="glass-panel recent-scans-panel" aria-labelledby="recent-scans-heading">
      <div className="panel-heading"><div><p className="eyebrow">YOUR CHECK HISTORY</p><h2 id="recent-scans-heading">Recent security activity</h2></div><Clock3 size={18} aria-hidden="true" /></div>
      {scans.length === 0 ? (
        <EmptyState icon={ScanSearch} title="No scans yet" description="Start by checking a job offer, recruiter message, or suspicious link." href="/job-offer-scanner" action="Start your first security check" />
      ) : (
        <>
          <div className="scan-table-wrap"><table className="scan-table"><thead><tr><th>TYPE</th><th>RESULT</th><th>RISK</th><th>DATE</th></tr></thead><tbody>
            {scans.map((scan, index) => <tr key={`${scan.scan_type}-${scan.created_at}-${index}`}><td>{formatScanType(scan.scan_type)}</td><td>Recorded</td><td><span className={`risk-tag risk-tag--${scan.risk_level.toLowerCase()}`}>{scan.risk_level}</span></td><td>{formatDate(scan.created_at)}</td></tr>)}
          </tbody></table></div>
          <Link className="panel-link recent-link" href="/job-offer-scanner">Start another check<ArrowUpRight size={14} aria-hidden="true" /></Link>
        </>
      )}
    </section>
  );
}