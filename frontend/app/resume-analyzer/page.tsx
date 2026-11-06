import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeAnalyzer } from "@/components/phase12/career-tools";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function ResumeAnalyzerPage() {
  const session = await requireUser("/resume-analyzer");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><ResumeAnalyzer /></DashboardShell>;
}