import { LucideIcon } from "lucide-react";

export function SecurityStatCard({
  title,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  title: string;
  value: number;
  detail: string;
  icon: LucideIcon;
  tone: "blue" | "cyan" | "amber" | "red";
}) {
  return (
    <article className="glass-panel stat-card">
      <div className={`stat-icon stat-icon--${tone}`}><Icon size={18} aria-hidden="true" /></div>
      <p className="stat-title">{title}</p>
      <div className="stat-value-row"><strong>{value}</strong><span>{detail}</span></div>
    </article>
  );
}