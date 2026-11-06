import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { FileStorage } from "@/components/phase12/file-storage";
import { loadStoredFiles } from "@/lib/stored-file-data";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function FileStoragePage() {
  const session = await requireUser("/file-storage");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  const files = await loadStoredFiles(session.token);
  if (!files) return <DashboardShell user={session.user}><main className="scanner-content"><p className="scanner-error" role="alert">Unable to load files. Refresh to retry.</p></main></DashboardShell>;
  return <DashboardShell user={session.user}><FileStorage initialFiles={files} /></DashboardShell>;
}