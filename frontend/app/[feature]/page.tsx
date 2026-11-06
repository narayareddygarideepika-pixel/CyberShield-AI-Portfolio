import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ShieldCheck } from "lucide-react";

const plannedFeatures: Record<string, { title: string; category: string; detail: string }> = {
  "job-offer-scanner": { title: "Job Offer Scanner", category: "CAREER SAFETY", detail: "Review an internship or job offer for scam indicators." },
  "threat-radar": { title: "Threat Radar", category: "THREAT INTELLIGENCE", detail: "A personal view of relevant security risks will be introduced in a later module." },
  "phishing-scanner": { title: "Phishing Scanner", category: "LINK SAFETY", detail: "Analyze a suspicious job, recruiter, or application link." },
  "fraud-detector": { title: "Fraud Detector", category: "MESSAGE SAFETY", detail: "Review suspicious recruitment and payment messages." },
  "recruiter-checker": { title: "Recruiter Checker", category: "IDENTITY CHECK", detail: "Check recruiter and company information before sharing details." },
  "password-analyzer": { title: "Password Analyzer", category: "ACCOUNT SAFETY", detail: "Privately assess password strength in a later security module." },
  "privacy-checker": { title: "Privacy Checker", category: "DATA SAFETY", detail: "Understand what personal information is safe to share." },
  "ai-security-coach": { title: "AI Security Coach", category: "SECURITY GUIDANCE", detail: "Personalized guidance will be introduced in a later module." },
  reports: { title: "Reports & Insights", category: "YOUR SECURITY RECORD", detail: "Your reports and longer-term insights will appear here in a later module." },
  alerts: { title: "Alerts", category: "PERSONAL NOTIFICATIONS", detail: "Your account alerts will be available here when notification workflows are introduced." },
  profile: { title: "Profile", category: "YOUR ACCOUNT", detail: "Account profile tools will be available in a later module." },
  settings: { title: "Settings", category: "PREFERENCES", detail: "Workspace preferences will be available in a later module." },
};

export default async function PlannedFeaturePage({ params }: { params: Promise<{ feature: string }> }) {
  const { feature } = await params;
  const item = plannedFeatures[feature];
  if (!item) notFound();

  return (
    <main className="planned-page">
      <header className="planned-header"><Link href="/dashboard" className="planned-brand"><ShieldCheck size={20} />CyberShield <b>AI</b></Link><span>PERSONAL SECURITY WORKSPACE</span></header>
      <section className="planned-content">
        <p className="eyebrow">{item.category}</p>
        <h1>{item.title}</h1>
        <p className="planned-description">{item.detail}</p>
        <div className="planned-status"><span className="planned-status-dot" />Coming in the next security module</div>
        <div className="planned-actions"><Link href="/dashboard"><ArrowLeft size={16} />Back to Command Center</Link><span>THIS TOOL IS NOT ACTIVE</span></div>
        <ArrowUpRight className="planned-watermark" size={180} aria-hidden="true" />
      </section>
    </main>
  );
}