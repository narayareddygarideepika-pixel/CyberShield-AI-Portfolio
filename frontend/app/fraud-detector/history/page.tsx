import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { FraudFeatureError } from "@/components/fraud-detector/fraud-error";
import { FraudHistory } from "@/components/fraud-detector/fraud-history";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadFraudHistory } from "@/lib/fraud-data";

export const dynamic = "force-dynamic";

export default async function FraudHistoryPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Ffraud-detector%2Fhistory");
  const [userResult, scans] = await Promise.all([loadCurrentUser(token), loadFraudHistory(token)]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error" || scans === null) return <FraudFeatureError retryHref="/fraud-detector/history" title="Unable to load fraud scan history." />;
  return <DashboardShell user={userResult.user}><FraudHistory initialScans={scans} /></DashboardShell>;
}