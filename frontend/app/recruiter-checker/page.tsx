import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RecruiterChecker } from "@/components/recruiter-checker/recruiter-checker";
import { RecruiterFeatureError } from "@/components/recruiter-checker/recruiter-error";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export default async function RecruiterCheckerPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Frecruiter-checker");
  const result = await loadCurrentUser(token);
  if (result.status === "unauthorized") redirect("/login?expired=1");
  if (result.status === "error") return <RecruiterFeatureError retryHref="/recruiter-checker" title="Unable to load Recruiter Checker." />;
  return <DashboardShell user={result.user}><RecruiterChecker /></DashboardShell>;
}