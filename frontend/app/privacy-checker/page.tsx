import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumePrivacyChecker } from "@/components/phase15/resume-privacy-checker";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function PrivacyCheckerPage() {
  const session = await requireUser("/privacy-checker");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><ResumePrivacyChecker /></DashboardShell>;
}