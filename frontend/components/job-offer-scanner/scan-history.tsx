"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BriefcaseBusiness, FileClock, LoaderCircle, Trash2 } from "lucide-react";

import { JobOfferScanSummary, formatScanDate, riskLabel } from "@/lib/job-offers";

export function ScanHistory({ initialScans }: { initialScans: JobOfferScanSummary[] }) {
  const [scans, setScans] = useState(initialScans);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function deleteScan(scanId: number) {
    if (!window.confirm("Delete this saved scan? This cannot be undone.")) return;
    setError("");
    setPendingId(scanId);
    try {
      const response = await fetch(`/api/job-offers/${scanId}`, { method: "DELETE" });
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
        <div className="scanner-heading-mark"><FileClock size={20} aria-hidden="true" /></div>
        <div><p className="eyebrow">YOUR SAVED CHECKS</p><h2>Job offer scan history</h2><p>Review your saved results. Message text is not shown in this list.</p></div>
        <Link className="scanner-history-link" href="/job-offer-scanner"><BriefcaseBusiness size={15} aria-hidden="true" />New scan</Link>
      </header>

      <section className="glass-panel history-panel" aria-labelledby="history-table-heading">
        <div className="panel-heading"><div><p className="eyebrow">PRIVATE TO YOUR ACCOUNT</p><h3 id="history-table-heading">Saved analyses</h3></div><span className="history-count">{scans.length} {scans.length === 1 ? "scan" : "scans"}</span></div>
        {error && <p className="scanner-error history-error" role="alert">{error}</p>}
        {scans.length === 0 ? (
          <div className="history-empty">
            <span><FileClock size={21} aria-hidden="true" /></span>
            <h3>No job offer scans yet</h3>
            <p>Your saved analysis results will appear here after you check an opportunity.</p>
            <Link className="primary-action" href="/job-offer-scanner">Start a scan<ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        ) : (
          <div className="history-table-wrap"><table className="history-table"><thead><tr><th>DATE</th><th>COMPANY</th><th>JOB ROLE</th><th>RISK</th><th>SCORE</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
            {scans.map((scan) => (
              <tr key={scan.scan_id}>
                <td>{formatScanDate(scan.created_at)}</td>
                <td>{scan.company_name || "Not provided"}</td>
                <td>{scan.job_role || "Not provided"}</td>
                <td><span className={`risk-tag risk-tag--${scan.risk_level}`}>{riskLabel(scan.risk_level)}</span></td>
                <td>{scan.risk_score} / 100</td>
                <td className="history-actions">
                  <Link href={`/job-offer-scanner/history/${scan.scan_id}`} aria-label={`Open scan ${scan.scan_id}`}>View<ArrowRight size={13} aria-hidden="true" /></Link>
                  <button type="button" onClick={() => deleteScan(scan.scan_id)} disabled={pendingId !== null} aria-label={`Delete scan ${scan.scan_id}`}>
                    {pendingId === scan.scan_id ? <LoaderCircle className="spin" size={15} aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </section>
    </main>
  );
}