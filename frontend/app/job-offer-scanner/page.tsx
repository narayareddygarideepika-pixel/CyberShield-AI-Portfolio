import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ScannerFeatureError } from "@/components/job-offer-scanner/feature-error";
import { JobOfferScanner } from "@/components/job-offer-scanner/job-offer-scanner";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export default async function JobOfferScannerPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Fjob-offer-scanner");
  const result = await loadCurrentUser(token);
  if (result.status === "unauthorized") redirect("/login?expired=1");
  if (result.status === "error") {
    return <ScannerFeatureError retryHref="/job-offer-scanner" title="Unable to load Job Offer Scanner." />;
  }
  return <DashboardShell user={result.user}><JobOfferScanner /></DashboardShell>;
}