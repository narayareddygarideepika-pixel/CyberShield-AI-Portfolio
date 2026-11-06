import Link from "next/link";
import { AlertTriangle, RotateCw } from "lucide-react";

export function ScannerFeatureError({ retryHref, title }: { retryHref: string; title: string }) {
  return (
    <main className="scanner-content">
      <section className="glass-panel scanner-unavailable" role="alert">
        <span><AlertTriangle size={21} aria-hidden="true" /></span>
        <h2>{title}</h2>
        <p>We could not load this information right now. Your saved scans have not been changed.</p>
        <Link className="secondary-action" href={retryHref}><RotateCw size={15} aria-hidden="true" />Retry</Link>
      </section>
    </main>
  );
}