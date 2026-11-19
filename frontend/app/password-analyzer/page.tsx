import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PasswordChecker } from "@/components/phase15/password-checker";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function PasswordAnalyzerPage() {
  const session = await requireUser("/password-analyzer");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><PasswordChecker /></DashboardShell>;
}