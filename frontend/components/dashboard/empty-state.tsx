import Link from "next/link";
import { ArrowRight, LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  href,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon"><Icon size={19} aria-hidden="true" /></span>
      <div><b>{title}</b><p>{description}</p></div>
      {href && action && <Link href={href}>{action}<ArrowRight size={14} aria-hidden="true" /></Link>}
    </div>
  );
}