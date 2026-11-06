import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PhishingFeatureError } from "@/components/phishing-scanner/phishing-error";
import { PhishingScanner } from "@/components/phishing-scanner/phishing-scanner";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadCurrentUser } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export default async function PhishingScannerPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Fphishing-scanner");
  const result = await loadCurrentUser(token);
  if (result.status === "unauthorized") redirect("/login?expired=1");
  if (result.status === "error") {
    return <PhishingFeatureError retryHref="/phishing-scanner" title="Unable to load Phishing Scanner." />;
  }
  return <DashboardShell user={result.user}><PhishingScanner /></DashboardShell>;
}