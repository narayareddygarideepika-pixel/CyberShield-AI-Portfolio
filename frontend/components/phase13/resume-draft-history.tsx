"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, FileClock, LoaderCircle, Trash2 } from "lucide-react";

import { formatDate } from "@/lib/dashboard";
import { ResumeDraftSummary } from "@/lib/resume-drafts";

const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

export function ResumeDraftHistory({ initialDrafts }: { initialDrafts: ResumeDraftSummary[] }) {
  const [drafts, setDrafts] = useState(initialDrafts);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const ready = useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);

  async function deleteDraft(draft: ResumeDraftSummary) {
    if (!window.confirm(`Delete the saved resume for ${draft.title}? This cannot be undone.`)) return;
    setPendingId(draft.id);
    setError("");
    try {
      const response = await fetch(`/api/resume-drafts/${draft.id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Unable to delete this draft right now.");
        return;
      }
      setDrafts((current) => current.filter((item) => item.id !== draft.id));
    } catch {
      setError("Unable to delete this draft right now.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><FileClock size={20} aria-hidden="true" /></div><div><p className="eyebrow">YOUR SAVED DOCUMENTS</p><h2>Resume draft history</h2><p>Only drafts you explicitly saved are stored in your account.</p></div><Link className="scanner-history-link" href="/resume-builder">New draft</Link></header>
      <section className="glass-panel history-panel" aria-labelledby="resume-history-heading">
        <div className="panel-heading"><div><p className="eyebrow">PRIVATE TO YOUR ACCOUNT</p><h3 id="resume-history-heading">Saved resume drafts</h3></div><span className="history-count">{drafts.length} {drafts.length === 1 ? "draft" : "drafts"}</span></div>
        {error && <p className="scanner-error" role="alert">{error}</p>}
        {drafts.length === 0 ? <div className="history-empty"><span><FileClock size={21} aria-hidden="true" /></span><h3>No saved drafts</h3><p>Build a resume and choose Save draft to keep it here.</p><Link className="primary-action" href="/resume-builder">Build a resume<ArrowRight size={14} aria-hidden="true" /></Link></div> : (
          <ul className="resume-draft-list">{drafts.map((draft)=><li key={draft.id}><span className="resume-draft-mark"><FileClock size={17} aria-hidden="true" /></span><span className="resume-draft-copy"><b>{draft.title}</b><small>Saved {formatDate(draft.created_at)}</small></span><Link className="secondary-action" href={`/resume-builder/history/${draft.id}`}>Open<ArrowRight size={13} aria-hidden="true" /></Link><button className="icon-button stored-file-delete" type="button" disabled={!ready || pendingId !== null} aria-label={`Delete resume draft ${draft.id}`} onClick={()=>deleteDraft(draft)}>{pendingId === draft.id ? <LoaderCircle className="spin" size={15} aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />}</button></li>)}</ul>
        )}
      </section>
    </main>
  );
}