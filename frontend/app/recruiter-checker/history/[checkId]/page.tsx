import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RecruiterFeatureError } from "@/components/recruiter-checker/recruiter-error";
import { RecruiterResultPanel } from "@/components/recruiter-checker/recruiter-result-panel";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadRecruiterCheck } from "@/lib/recruiter-data";

export const dynamic = "force-dynamic";

export default async function RecruiterCheckDetailPage({ params }: { params: Promise<{ checkId: string }> }) {
  const { checkId } = await params;
  if (!/^\d+$/.test(checkId)) notFound();
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Frecruiter-checker%2Fhistory");
  const [userResult, check] = await Promise.all([loadCurrentUser(token), loadRecruiterCheck(token, checkId)]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error") return <RecruiterFeatureError retryHref={`/recruiter-checker/history/${checkId}`} title="Unable to load this saved recruiter check." />;
  if (!check) notFound();
  return <DashboardShell user={userResult.user}><main className="scanner-content"><RecruiterResultPanel result={check} /></main></DashboardShell>;
}