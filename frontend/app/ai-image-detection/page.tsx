import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AIImageDetector } from "@/components/phase15/ai-image-detector";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function AIImageDetectionPage() {
  const session = await requireUser("/ai-image-detection");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><AIImageDetector /></DashboardShell>;
}