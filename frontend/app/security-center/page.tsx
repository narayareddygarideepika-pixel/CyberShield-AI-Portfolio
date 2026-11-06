import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SecurityCenter } from "@/components/phase12/security-center";
import { loadDashboard } from "@/lib/dashboard-data";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function SecurityCenterPage() {
  const session = await requireUser("/security-center");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  const dashboard = await loadDashboard(session.token);
  if (dashboard.status === "unauthorized") redirect("/login?expired=1");
  if (dashboard.status === "error") return <DashboardShell user={session.user}><main className="scanner-content"><p className="scanner-error" role="alert">Unable to load security status.</p></main></DashboardShell>;
  return <DashboardShell user={dashboard.user}><SecurityCenter summary={dashboard.summary} /></DashboardShell>;
}