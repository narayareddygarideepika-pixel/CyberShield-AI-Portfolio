import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { CommandCenter } from "@/components/dashboard/command-center";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { AUTH_COOKIE_NAME } from "@/lib/auth-session";
import { loadDashboard } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect("/login?next=%2Fdashboard");

  const result = await loadDashboard(token);
  if (result.status === "unauthorized") redirect("/login?expired=1");
  if (result.status === "error") return <DashboardError />;

  return <CommandCenter user={result.user} summary={result.summary} />;
}