import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CareerGuidance } from "@/components/phase12/career-tools";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function CareerGuidancePage() {
  const session = await requireUser("/career-guidance");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><CareerGuidance /></DashboardShell>;
}