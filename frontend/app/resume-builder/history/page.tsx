import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeDraftHistory } from "@/components/phase13/resume-draft-history";
import { requireUser } from "@/lib/require-user";
import { loadResumeDrafts } from "@/lib/resume-drafts-data";

export const dynamic = "force-dynamic";

export default async function ResumeDraftHistoryPage() {
  const session = await requireUser("/resume-builder/history");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  const drafts = await loadResumeDrafts(session.token);
  if (!drafts) return <DashboardShell user={session.user}><main className="scanner-content"><p className="scanner-error" role="alert">Unable to load saved resume drafts.</p></main></DashboardShell>;
  return <DashboardShell user={session.user}><ResumeDraftHistory initialDrafts={drafts} /></DashboardShell>;
}