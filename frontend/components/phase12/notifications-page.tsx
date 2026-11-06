import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { NotificationCenter } from "@/components/phase12/notification-center";
import { loadAlerts } from "@/lib/alerts-data";
import { requireUser } from "@/lib/require-user";

export async function NotificationsPage() {
  const session = await requireUser("/alerts");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  const alerts = await loadAlerts(session.token);
  if (!alerts) return <DashboardShell user={session.user}><main className="scanner-content"><p className="scanner-error" role="alert">Unable to load notifications. Refresh to retry.</p></main></DashboardShell>;
  return <DashboardShell user={session.user}><NotificationCenter initialAlerts={alerts.alerts} initialUnreadCount={alerts.unread_count} /></DashboardShell>;
}