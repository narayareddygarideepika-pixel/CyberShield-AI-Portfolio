import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RecruiterFeatureError } from "@/components/recruiter-checker/recruiter-error";
import { RecruiterHistory } from "@/components/recruiter-checker/recruiter-history";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadRecruiterHistory } from "@/lib/recruiter-data";

export const dynamic = "force-dynamic";

export default async function RecruiterHistoryPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Frecruiter-checker%2Fhistory");
  const [userResult, checks] = await Promise.all([loadCurrentUser(token), loadRecruiterHistory(token)]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error" || checks === null) return <RecruiterFeatureError retryHref="/recruiter-checker/history" title="Unable to load recruiter check history." />;
  return <DashboardShell user={userResult.user}><RecruiterHistory initialChecks={checks} /></DashboardShell>;
}