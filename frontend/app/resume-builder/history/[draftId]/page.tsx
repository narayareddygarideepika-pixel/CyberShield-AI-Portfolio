import { notFound } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeDraftDetail } from "@/components/phase13/resume-draft-detail";
import { loadResumeDraft } from "@/lib/resume-drafts-data";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function ResumeDraftDetailPage({ params }: { params: Promise<{ draftId: string }> }) {
  const { draftId } = await params;
  if (!/^\d+$/.test(draftId)) notFound();
  const session = await requireUser(`/resume-builder/history/${draftId}`);
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  const draft = await loadResumeDraft(session.token, Number(draftId));
  if (!draft) notFound();
  return <DashboardShell user={session.user}><ResumeDraftDetail draft={draft} /></DashboardShell>;
}