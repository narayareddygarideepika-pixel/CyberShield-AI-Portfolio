import { ArrowUpRight, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { DashboardSummary, DashboardUser } from "@/lib/dashboard";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function WelcomeSection({ user, summary }: { user: DashboardUser; summary: DashboardSummary }) {
  const status = summary.protection_status;
  const label = status === "ready" ? "Ready" : status === "protected" ? "Protected" : "Needs attention";
  const description = status === "ready"
    ? "Start your first security check to build your protection profile."
    : status === "protected"
      ? "Your recent checks show no high-risk activity."
      : "Recent checks found high-risk activity that needs review.";

  return (
    <section className="welcome-section">
      <div>
        <p className="eyebrow">YOUR CAREER SAFETY, AT A GLANCE</p>
        <h2>{getGreeting()}, {user.name.trim().split(/\s+/)[0]}</h2>
        <p className="welcome-copy">Your personal security command center is ready.</p>
      </div>
      <div className={`protection-status protection-status--${status}`}>
        <span className="status-icon"><ShieldCheck size={18} aria-hidden="true" /></span>
        <span><small>PROTECTION STATUS</small><b>{label}</b><span>{description}</span></span>
        {status === "ready" && <Link href="/job-offer-scanner" aria-label="Start a security check"><ArrowUpRight size={17} /></Link>}
      </div>
    </section>
  );
}