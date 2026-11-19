"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BadgeAlert,
  Bell,
  BrainCircuit,
  BriefcaseBusiness,
  FileText,
  ScanEye,
  KeyRound,
  LayoutDashboard,
  Link2,
  LockKeyhole,
  Radar,
  QrCode,
  Settings2,
  ShieldCheck,
  UserRound,
  UserRoundCheck,
  X,
} from "lucide-react";

const mainLinks = [
  { label: "Command Center", href: "/dashboard", icon: LayoutDashboard },
  { label: "Security Center", href: "/security-center", icon: ShieldCheck },
  { label: "Activity History", href: "/activity-history", icon: Activity },
  { label: "Resume Analyzer", href: "/resume-analyzer", icon: FileText },
  { label: "Resume Builder", href: "/resume-builder", icon: FileText },
  { label: "Interview Practice", href: "/interview-coach", icon: BrainCircuit },
  { label: "Career Guidance", href: "/career-guidance", icon: BriefcaseBusiness },
  { label: "File Storage", href: "/file-storage", icon: FileText },
  { label: "Job Offer Scanner", href: "/job-offer-scanner", icon: BriefcaseBusiness },
  { label: "Threat Radar", href: "/threat-radar", icon: Radar, comingSoon: true },
  { label: "Phishing Scanner", href: "/phishing-scanner", icon: Link2 },
  { label: "QR Security Analyzer", href: "/qr-analyzer", icon: QrCode },
  { label: "AI Image Detector", href: "/ai-image-detection", icon: ScanEye },
  { label: "Fraud Detector", href: "/fraud-detector", icon: BadgeAlert },
  { label: "Recruiter Checker", href: "/recruiter-checker", icon: UserRoundCheck },
  { label: "Password Security Checker", href: "/password-analyzer", icon: KeyRound },
  { label: "Resume Privacy Checker", href: "/privacy-checker", icon: LockKeyhole },
  { label: "AI Security Coach", href: "/ai-security-coach", icon: BrainCircuit, comingSoon: true },
  { label: "Reports & Insights", href: "/reports", icon: FileText, comingSoon: true },
  { label: "Notifications", href: "/notifications", icon: Bell },
];

export function DashboardSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className={`dashboard-sidebar${open ? " dashboard-sidebar--open" : ""}`} aria-label="Main navigation">
      <div className="sidebar-brand-row">
        <Link href="/dashboard" className="sidebar-brand" onClick={onClose}>
          <span className="brand-shield"><ShieldCheck size={21} aria-hidden="true" /></span>
          <span className="brand-name">CyberShield <b>AI</b></span>
        </Link>
        <button className="icon-button sidebar-close" type="button" onClick={onClose} aria-label="Close navigation">
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <p className="sidebar-section-label">SECURITY WORKSPACE</p>
      <nav className="sidebar-nav">
        {mainLinks.map(({ label, href, icon: Icon, comingSoon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`sidebar-link${active ? " sidebar-link--active" : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={onClose}
            >
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
              {comingSoon && <span className="sidebar-link-status">Coming Soon</span>}
              {active && <span className="sidebar-active-mark" aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-spacer" />
      <div className="sidebar-footer-links">
        <Link href="/profile" className="sidebar-link" onClick={onClose}>
          <UserRound size={17} aria-hidden="true" /><span>Profile</span>
        </Link>
        <Link href="/settings" className="sidebar-link" onClick={onClose}>
          <Settings2 size={17} aria-hidden="true" /><span>Settings</span>
        </Link>
      </div>
      <div className="sidebar-session">
        <span className="session-indicator" aria-hidden="true" />
        <span>Personal workspace</span>
        <Activity size={14} aria-hidden="true" />
      </div>
      <button className="sidebar-signout" type="button" onClick={signOut}>Sign out</button>
    </aside>
  );
}