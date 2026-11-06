import Link from "next/link";
import { AlertTriangle, RotateCw } from "lucide-react";

export function DashboardError() {
  return (
    <main className="dashboard-error-page">
      <div className="glass-panel dashboard-error-panel">
        <span className="error-symbol"><AlertTriangle size={22} aria-hidden="true" /></span>
        <h1>Unable to load your security overview.</h1>
        <p>Your account is still protected. The overview service may be unavailable right now.</p>
        <Link href="/dashboard"><RotateCw size={16} aria-hidden="true" />Retry</Link>
      </div>
    </main>
  );
}