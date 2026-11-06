import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { FraudDetector } from "@/components/fraud-detector/fraud-detector";
import { FraudFeatureError } from "@/components/fraud-detector/fraud-error";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export default async function FraudDetectorPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Ffraud-detector");
  const result = await loadCurrentUser(token);
  if (result.status === "unauthorized") redirect("/login?expired=1");
  if (result.status === "error") return <FraudFeatureError retryHref="/fraud-detector" title="Unable to load Fraud Detector." />;
  return <DashboardShell user={result.user}><FraudDetector /></DashboardShell>;
}