import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PhishingFeatureError } from "@/components/phishing-scanner/phishing-error";
import { PhishingResultPanel } from "@/components/phishing-scanner/phishing-result-panel";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadPhishingScan } from "@/lib/phishing-data";

export const dynamic = "force-dynamic";

export default async function PhishingScanDetailPage({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  if (!/^\d+$/.test(scanId)) notFound();
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Fphishing-scanner%2Fhistory");
  const [userResult, scan] = await Promise.all([loadCurrentUser(token), loadPhishingScan(token, scanId)]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error") {
    return <PhishingFeatureError retryHref={`/phishing-scanner/history/${scanId}`} title="Unable to load this saved scan." />;
  }
  if (!scan) notFound();
  return <DashboardShell user={userResult.user}><main className="scanner-content"><PhishingResultPanel result={scan} /></main></DashboardShell>;
}