import Link from "next/link";
import {
  ArrowUpRight,
  BadgeAlert,
  BriefcaseBusiness,
  KeyRound,
  Link2,
  LockKeyhole,
  UserRoundCheck,
} from "lucide-react";

const actions = [
  { title: "Job Offer Scan", description: "Review an internship or job offer for scam indicators.", href: "/job-offer-scanner", icon: BriefcaseBusiness, tone: "blue" },
  { title: "Phishing Scan", description: "Inspect a suspicious job or recruiter link.", href: "/phishing-scanner", icon: Link2, tone: "cyan" },
  { title: "Fraud Check", description: "Review a recruitment or payment message.", href: "/fraud-detector", icon: BadgeAlert, tone: "rose" },
  { title: "Recruiter Check", description: "Check recruiter and company details.", href: "/recruiter-checker", icon: UserRoundCheck, tone: "violet" },
  { title: "Password Check", description: "Check password strength privately.", href: "/password-analyzer", icon: KeyRound, tone: "amber" },
  { title: "Privacy Check", description: "Understand what information is safe to share.", href: "/privacy-checker", icon: LockKeyhole, tone: "slate" },
] as const;

export function QuickActions() {
  return (
    <section className="quick-actions-section" aria-labelledby="quick-actions-heading">
      <div className="section-heading"><div><p className="eyebrow">TAKE A CLOSER LOOK</p><h2 id="quick-actions-heading">Quick security actions</h2></div><span>TOOLS</span></div>
      <div className="quick-actions-grid">
        {actions.map(({ title, description, href, icon: Icon, tone }) => (
          <Link className="glass-panel quick-action" href={href} key={title}>
            <span className={`action-icon action-icon--${tone}`}><Icon size={18} aria-hidden="true" /></span>
            <span className="action-copy"><b>{title}</b><small>{description}</small></span>
            <ArrowUpRight className="action-arrow" size={16} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}