import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsForm } from "@/components/phase13/settings-form";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireUser("/settings");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><SettingsForm initialPreferences={session.user.preferences} /></DashboardShell>;
}