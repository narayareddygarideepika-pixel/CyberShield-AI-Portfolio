"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, FileClock, Globe2, LoaderCircle, Trash2 } from "lucide-react";

import { formatPhishingDate, PhishingScanSummary, phishingRiskLabel } from "@/lib/phishing";

export function PhishingHistory({ initialScans }: { initialScans: PhishingScanSummary[] }) {
  const [scans, setScans] = useState(initialScans);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function deleteScan(scanId: number) {
    if (!window.confirm("Delete this saved URL scan? This cannot be undone.")) return;
    setError("");
    setPendingId(scanId);
    try {
      const response = await fetch(`/api/phishing/${scanId}`, { method: "DELETE" });
      if (!response.ok) {
        setError(response.status === 404 ? "Scan not found." : "Unable to delete this scan right now.");
        return;
      }
      setScans((current) => current.filter((scan) => scan.scan_id !== scanId));
    } catch {
      setError("Unable to delete this scan right now.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark phishing-heading-mark"><FileClock size={20} aria-hidden="true" /></div>
        <div><p className="eyebrow">YOUR SAVED CHECKS</p><h2>Phishing scan history</h2><p>Review saved URL structure checks. Destinations are never linked here.</p></div>
        <Link className="scanner-history-link" href="/phishing-scanner"><Globe2 size={15} aria-hidden="true" />New scan</Link>
      </header>

      <section className="glass-panel history-panel" aria-labelledby="phishing-history-heading">
        <div className="panel-heading"><div><p className="eyebrow">PRIVATE TO YOUR ACCOUNT</p><h3 id="phishing-history-heading">Saved URL analyses</h3></div><span className="history-count">{scans.length} {scans.length === 1 ? "scan" : "scans"}</span></div>
        {error && <p className="scanner-error history-error" role="alert">{error}</p>}
        {scans.length === 0 ? (
          <div className="history-empty"><span><FileClock size={21} aria-hidden="true" /></span><h3>No phishing scans yet</h3><p>Saved static URL analyses will appear here after you check a link.</p><Link className="primary-action" href="/phishing-scanner">Analyze a URL<ArrowRight size={15} aria-hidden="true" /></Link></div>
        ) : (
          <div className="history-table-wrap"><table className="history-table phishing-history-table"><thead><tr><th>DATE</th><th>ANALYZED URL</th><th>RISK</th><th>SCORE</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
            {scans.map((scan) => (
              <tr key={scan.scan_id}>
                <td>{formatPhishingDate(scan.created_at)}</td>
                <td><code className="history-url-text">{scan.url}</code></td>
                <td><span className={`risk-tag risk-tag--${scan.risk_level}`}>{phishingRiskLabel(scan.risk_level)}</span></td>
                <td>{scan.risk_score} / 100</td>
                <td className="history-actions"><Link href={`/phishing-scanner/history/${scan.scan_id}`} aria-label={`Open phishing scan ${scan.scan_id}`}>View<ArrowRight size={13} aria-hidden="true" /></Link><button type="button" onClick={() => deleteScan(scan.scan_id)} disabled={pendingId !== null} aria-label={`Delete phishing scan ${scan.scan_id}`}>{pendingId === scan.scan_id ? <LoaderCircle className="spin" size={15} aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />}</button></td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </section>
    </main>
  );
}