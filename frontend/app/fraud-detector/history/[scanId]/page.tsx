import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { FraudFeatureError } from "@/components/fraud-detector/fraud-error";
import { FraudResultPanel } from "@/components/fraud-detector/fraud-result-panel";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";
import { loadFraudScan } from "@/lib/fraud-data";

export const dynamic = "force-dynamic";

export default async function FraudScanDetailPage({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  if (!/^\d+$/.test(scanId)) notFound();
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Ffraud-detector%2Fhistory");
  const [userResult, scan] = await Promise.all([loadCurrentUser(token), loadFraudScan(token, scanId)]);
  if (userResult.status === "unauthorized") redirect("/login?expired=1");
  if (userResult.status === "error") return <FraudFeatureError retryHref={`/fraud-detector/history/${scanId}`} title="Unable to load this saved fraud analysis." />;
  if (!scan) notFound();
  return <DashboardShell user={userResult.user}><main className="scanner-content"><FraudResultPanel result={scan} /></main></DashboardShell>;
}