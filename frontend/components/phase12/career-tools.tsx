"use client";

import Link from "next/link";
import { FormEvent, useState, useSyncExternalStore } from "react";
import { ArrowRight, FileClock, FileText, LoaderCircle, Printer, Save, Sparkles } from "lucide-react";

import { ResumeDraftSummary } from "@/lib/resume-drafts";

const STOP_WORDS = new Set(["about", "after", "also", "and", "are", "for", "from", "have", "into", "our", "that", "their", "them", "then", "this", "with", "will", "your", "you", "the", "theirs", "work", "working", "years", "year", "role", "team", "strong", "ability", "experience", "skills", "including"]);
const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

function useHydrated() {
  return useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);
}
function splitTerms(value: string) {
  return [...new Set(value.toLowerCase().match(/[a-z][a-z+#.-]{2,}/g) || [])]
    .filter((term) => !STOP_WORDS.has(term))
    .slice(0, 40);
}

export function ResumeAnalyzer() {
  const [analysis, setAnalysis] = useState<{ matched: string[]; missing: string[]; wordCount: number } | null>(null);
  const ready = useHydrated();

  function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const resume = String(form.get("resume") || "").trim();
    const description = String(form.get("job_description") || "").trim();
    const terms = splitTerms(description);
    const normalized = resume.toLowerCase();
    setAnalysis({
      matched: terms.filter((term) => normalized.includes(term)),
      missing: terms.filter((term) => !normalized.includes(term)),
      wordCount: resume ? resume.split(/\s+/).length : 0,
    });
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><FileText size={20} aria-hidden="true" /></div><div><p className="eyebrow">CAREER DOCUMENTS</p><h2>Resume Analyzer</h2><p>Compare your resume text with a job description using local keyword matching.</p></div></header>
      <div className="scanner-layout">
        <section className="glass-panel scanner-form-panel"><div className="panel-heading"><div><p className="eyebrow">LOCAL TEXT REVIEW</p><h3>Compare two documents</h3></div></div>
          <form className="career-form" method="post" onSubmit={analyze}>
            <label className="scanner-field"><span>Resume text</span><textarea name="resume" required maxLength={30000} rows={12} placeholder="Paste your resume text, including skills and experience." /></label>
            <label className="scanner-field"><span>Job description</span><textarea name="job_description" required maxLength={20000} rows={9} placeholder="Paste the role description you want to compare." /></label>
            <button className="analyze-button" type="submit" disabled={!ready}><Sparkles size={16} aria-hidden="true" />Compare keywords<ArrowRight size={15} aria-hidden="true" /></button>
          </form>
        </section>
        <aside className="glass-panel career-result-panel" aria-live="polite">
          <p className="eyebrow">TRANSPARENT MATCHING</p>
          {!analysis ? <><h3>Keyword coverage</h3><p>Enter both documents to see exact term overlap and terms not found in your resume.</p><p className="career-caveat">This does not predict or guarantee an ATS result, interview, or job offer.</p></> : <>
            <h3>{analysis.matched.length} of {analysis.matched.length + analysis.missing.length} role terms found</h3>
            <p>{analysis.wordCount} words in the supplied resume text. Matching is case-insensitive substring matching.</p>
            <div className="career-term-section"><b>Found in resume</b><div className="career-term-list">{analysis.matched.length ? analysis.matched.map((term)=><span key={term}>{term}</span>) : <small>No matching terms found.</small>}</div></div>
            <div className="career-term-section"><b>Not found</b><div className="career-term-list career-term-list--missing">{analysis.missing.length ? analysis.missing.map((term)=><span key={term}>{term}</span>) : <small>All selected terms were found.</small>}</div></div>
            <p className="career-caveat">This is a transparent text comparison, not an external ATS score or hiring recommendation.</p>
          </>}
        </aside>
      </div>
    </main>
  );
}
type ResumeDraft = { name: string; email: string; phone: string; location: string; summary: string; skills: string; experience: string; education: string };

const EMPTY_RESUME: ResumeDraft = { name: "", email: "", phone: "", location: "", summary: "", skills: "", experience: "", education: "" };

export function ResumeBuilder({ initialDrafts }: { initialDrafts: ResumeDraftSummary[] }) {
  const [draft, setDraft] = useState<ResumeDraft | null>(null);
  const [savedDrafts, setSavedDrafts] = useState(initialDrafts);
  const [savedDraftId, setSavedDraftId] = useState<number | null>(null);
  const [savePending, setSavePending] = useState(false);
  const [saveError, setSaveError] = useState("");
  const ready = useHydrated();

  function build(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setDraft(Object.fromEntries(Object.keys(EMPTY_RESUME).map((key) => [key, String(form.get(key) || "").trim()])) as ResumeDraft);
    setSavedDraftId(null);
    setSaveError("");
  }

  async function saveDraft() {
    if (!draft || savedDraftId !== null) return;
    setSavePending(true);
    setSaveError("");
    try {
      const response = await fetch("/api/resume-drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const body = await response.json().catch(() => null) as ResumeDraftSummary | { message?: string } | null;
      if (!response.ok || !body || "message" in body) {
        setSaveError((body && "message" in body && body.message) || "Unable to save this resume draft.");
        return;
      }
      const saved = body as ResumeDraftSummary;
      setSavedDrafts((current) => [saved, ...current]);
      setSavedDraftId(saved.id);
    } catch {
      setSaveError("Unable to save this resume draft.");
    } finally {
      setSavePending(false);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><FileText size={20} aria-hidden="true" /></div><div><p className="eyebrow">CAREER DOCUMENTS</p><h2>Resume Builder</h2><p>Structure your details into a clean, printable resume.</p></div></header>
      <div className="resume-builder-grid">
        <section className="glass-panel scanner-form-panel"><div className="panel-heading"><div><p className="eyebrow">YOUR CONTENT</p><h3>Resume details</h3></div></div>
          <form className="career-form" method="post" onSubmit={build}>
            <div className="scanner-fields-grid"><label className="scanner-field"><span>Full name</span><input name="name" required maxLength={150} /></label><label className="scanner-field"><span>Email</span><input name="email" type="email" required maxLength={320} /></label><label className="scanner-field"><span>Phone</span><input name="phone" maxLength={50} /></label><label className="scanner-field"><span>Location</span><input name="location" maxLength={120} /></label></div>
            <label className="scanner-field"><span>Professional summary</span><textarea name="summary" rows={4} maxLength={3000} placeholder="A concise summary of your experience and focus." /></label>
            <label className="scanner-field"><span>Skills</span><textarea name="skills" rows={3} maxLength={3000} placeholder="Separate skills with commas or line breaks." /></label>
            <label className="scanner-field"><span>Experience</span><textarea name="experience" rows={7} maxLength={10000} placeholder="Role, organization, dates, and achievements." /></label>
            <label className="scanner-field"><span>Education</span><textarea name="education" rows={4} maxLength={5000} placeholder="Program, institution, and dates." /></label>
            <button className="analyze-button" type="submit" disabled={!ready}><FileText size={16} aria-hidden="true" />Build preview<ArrowRight size={15} aria-hidden="true" /></button>
          </form>
        </section>
        <section className="glass-panel resume-preview-panel" aria-live="polite"><div className="panel-heading"><div><p className="eyebrow">PRINTABLE PREVIEW</p><h3>Resume preview</h3></div><div className="resume-preview-actions">{draft&&<button className="secondary-action" type="button" onClick={()=>window.print()}><Printer size={14} aria-hidden="true" />Print / Save as PDF</button>}<Link className="panel-link" href="/resume-builder/history"><FileClock size={14} aria-hidden="true" />Saved drafts ({savedDrafts.length})</Link></div></div>
          {!draft ? <p className="career-caveat">Complete the form and build a preview. Your information stays in this browser session and is not saved to the server.</p> : <article className="resume-document"><h3>{draft.name}</h3><p className="resume-contact">{[draft.email,draft.phone,draft.location].filter(Boolean).join(" · ")}</p>{draft.summary&&<section><h4>Summary</h4><p>{draft.summary}</p></section>}{draft.skills&&<section><h4>Skills</h4><p>{draft.skills}</p></section>}{draft.experience&&<section><h4>Experience</h4><p>{draft.experience}</p></section>}{draft.education&&<section><h4>Education</h4><p>{draft.education}</p></section>}</article>}
          {draft && <div className="resume-save-actions">{saveError && <p className="scanner-error" role="alert">{saveError}</p>}{savedDraftId !== null && <p className="form-success" role="status">Draft saved privately to your account.</p>}<button className="secondary-action" type="button" onClick={saveDraft} disabled={!ready || savePending || savedDraftId !== null}>{savePending ? <LoaderCircle className="spin" size={14} aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}{savedDraftId !== null ? "Draft saved" : savePending ? "Saving draft..." : "Save draft"}</button></div>}
        </section>
      </div>
    </main>
  );
}
