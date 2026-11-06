import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ActivityHistory } from "@/components/phase12/activity-history";
import { loadActivity } from "@/lib/activity-data";
import { requireUser } from "@/lib/require-user";

export async function ActivityPage() {
  const session = await requireUser("/activity-history");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  const entries = await loadActivity(session.token);
  if (!entries) return <DashboardShell user={session.user}><main className="scanner-content"><p className="scanner-error" role="alert">Unable to load activity history. Refresh to retry.</p></main></DashboardShell>;
  return <DashboardShell user={session.user}><ActivityHistory entries={entries} /></DashboardShell>;
}