import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ScannerFeatureError } from "@/components/job-offer-scanner/feature-error";
import { ScanHistory } from "@/components/job-offer-scanner/scan-history";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadJobOfferHistory } from "@/lib/job-offer-data";

export const dynamic = "force-dynamic";

export default async function JobOfferHistoryPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Fjob-offer-scanner%2Fhistory");
  const [userResult, scans] = await Promise.all([loadCurrentUser(token), loadJobOfferHistory(token)]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error" || scans === null) {
    return <ScannerFeatureError retryHref="/job-offer-scanner/history" title="Unable to load scan history." />;
  }
  return <DashboardShell user={userResult.user}><ScanHistory initialScans={scans} /></DashboardShell>;
}