import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeBuilder } from "@/components/phase12/career-tools";
import { requireUser } from "@/lib/require-user";
import { loadResumeDrafts } from "@/lib/resume-drafts-data";

export const dynamic = "force-dynamic";

export default async function ResumeBuilderPage() {
  const session = await requireUser("/resume-builder");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  const drafts = await loadResumeDrafts(session.token);
  if (!drafts) return <DashboardShell user={session.user}><main className="scanner-content"><p className="scanner-error" role="alert">Unable to load saved drafts.</p></main></DashboardShell>;
  return <DashboardShell user={session.user}><ResumeBuilder initialDrafts={drafts} /></DashboardShell>;
}