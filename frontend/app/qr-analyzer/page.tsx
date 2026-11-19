import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { QRAnalyzer } from "@/components/phase15/qr-analyzer";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function QRAnalyzerPage() {
  const session = await requireUser("/qr-analyzer");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><QRAnalyzer /></DashboardShell>;
}