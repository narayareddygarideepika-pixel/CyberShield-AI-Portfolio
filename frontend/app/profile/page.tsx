import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProfileForm } from "@/components/phase12/profile-form";
import { requireUser } from "@/lib/require-user";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireUser("/profile");
  if (!session) return <main className="scanner-content"><p className="scanner-error" role="alert">Unable to load your account.</p></main>;
  return <DashboardShell user={session.user}><ProfileForm name={session.user.name} email={session.user.email} /></DashboardShell>;
}