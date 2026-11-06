import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ScanResultPanel } from "@/components/job-offer-scanner/scan-result-panel";
import { ScannerFeatureError } from "@/components/job-offer-scanner/feature-error";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadJobOfferScan } from "@/lib/job-offer-data";

export const dynamic = "force-dynamic";

export default async function JobOfferScanDetailPage({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  if (!/^\d+$/.test(scanId)) notFound();
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Fjob-offer-scanner%2Fhistory");
  const [userResult, scan] = await Promise.all([
    loadCurrentUser(token),
    loadJobOfferScan(token, scanId),
  ]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error") {
    return <ScannerFeatureError retryHref={`/job-offer-scanner/history/${scanId}`} title="Unable to load this saved scan." />;
  }
  if (!scan) notFound();
  return <DashboardShell user={userResult.user}><main className="scanner-content"><ScanResultPanel result={scan} /></main></DashboardShell>;
}