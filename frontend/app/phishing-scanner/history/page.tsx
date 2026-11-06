import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PhishingFeatureError } from "@/components/phishing-scanner/phishing-error";
import { PhishingHistory } from "@/components/phishing-scanner/phishing-history";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadPhishingHistory } from "@/lib/phishing-data";

export const dynamic = "force-dynamic";

export default async function PhishingHistoryPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Fphishing-scanner%2Fhistory");
  const [userResult, scans] = await Promise.all([loadCurrentUser(token), loadPhishingHistory(token)]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error" || scans === null) {
    return <PhishingFeatureError retryHref="/phishing-scanner/history" title="Unable to load phishing scan history." />;
  }
  return <DashboardShell user={userResult.user}><PhishingHistory initialScans={scans} /></DashboardShell>;
}