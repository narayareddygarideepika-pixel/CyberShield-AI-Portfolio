import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AIInterviewCoach } from "@/components/phase15/ai-interview-coach";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function InterviewCoachPage() {
  const session = await requireUser("/interview-coach");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><AIInterviewCoach /></DashboardShell>;
}