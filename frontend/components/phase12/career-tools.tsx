"use client";

import Link from "next/link";
import { FormEvent, useState, useSyncExternalStore } from "react";
import { ArrowRight, BriefcaseBusiness, FileClock, FileText, LoaderCircle, Printer, RotateCcw, Save, Sparkles } from "lucide-react";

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

const INTERVIEW_QUESTIONS = [
  "Tell me about a project where you solved a difficult problem.",
  "Describe a time you received feedback and how you used it.",
  "How do you decide what to do when several deadlines compete?",
];

export function InterviewCoach() {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [review, setReview] = useState<string[]>([]);
  const ready = useHydrated();
  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  function reviewAnswer() {
    const lower = answer.toLowerCase();
    const checks = [
      wordCount >= 35 ? "Specific detail: enough context to explain your example." : "Add context: aim for a few complete sentences.",
      /\b(i|we)\b/.test(lower) ? "Ownership: explain what you personally did." : "Ownership: clarify your own contribution.",
      /\b(result|improved|reduced|increased|learned|achieved|saved|delivered)\b/.test(lower) ? "Outcome: a result or lesson is present." : "Outcome: include a result, measure, or lesson.",
      /\b(first|then|because|finally|after|before)\b/.test(lower) ? "Structure: sequence or reasoning is present." : "Structure: explain the situation, action, and outcome in order.",
    ];
    setReview(checks);
  }

  function nextQuestion() {
    setQuestionIndex((current) => (current + 1) % INTERVIEW_QUESTIONS.length);
    setAnswer("");
    setReview([]);
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><BriefcaseBusiness size={20} aria-hidden="true" /></div><div><p className="eyebrow">PRACTICE WORKSPACE</p><h2>Interview Coach</h2><p>Practice a response and get an explainable structure checklist.</p></div></header>
      <div className="career-practice-grid"><section className="glass-panel scanner-form-panel"><p className="eyebrow">QUESTION {questionIndex + 1} / {INTERVIEW_QUESTIONS.length}</p><h3 className="practice-question">{INTERVIEW_QUESTIONS[questionIndex]}</h3><label className="scanner-field"><span>Your answer</span><textarea value={answer} onChange={(event)=>{setAnswer(event.target.value);setReview([]);}} disabled={!ready} rows={11} maxLength={8000} placeholder="Write your response. Include the situation, your actions, and the outcome." /></label><div className="practice-controls"><span className="history-count">{wordCount} words</span><button className="secondary-action" type="button" onClick={nextQuestion} disabled={!ready}><RotateCcw size={14} aria-hidden="true" />Next question</button><button className="analyze-button" type="button" onClick={reviewAnswer} disabled={!ready || !answer.trim()}><Sparkles size={15} aria-hidden="true" />Review structure</button></div></section>
        <aside className="glass-panel career-result-panel"><p className="eyebrow">SELF-REVIEW RUBRIC</p><h3>{review.length ? "Response checklist" : "A clear answer includes"}</h3>{review.length ? <ul className="rubric-list">{review.map((item)=><li key={item}>{item}</li>)}</ul> : <ul className="rubric-list"><li>Brief situation and context</li><li>Your specific actions and decisions</li><li>Outcome, measure, or lesson learned</li></ul>}<p className="career-caveat">This checklist runs locally in your browser. It is not an AI interview or hiring evaluation.</p></aside></div>
    </main>
  );
}

const CAREER_PATHS = [
  { title: "Security analyst", terms: ["security", "network", "incident", "risk", "linux", "python", "cloud"], next: "Build a small threat-analysis write-up and document how you reached each conclusion." },
  { title: "Software developer", terms: ["javascript", "typescript", "python", "java", "react", "api", "testing", "git"], next: "Choose one project and explain its users, technical choices, and measurable outcome." },
  { title: "Data analyst", terms: ["sql", "excel", "python", "statistics", "dashboard", "visualization", "analytics"], next: "Create a concise analysis with a clear question, reproducible steps, and a chart." },
  { title: "Product designer", terms: ["design", "figma", "research", "prototype", "accessibility", "usability", "visual"], next: "Write a short case study showing the user need, iterations, and tradeoffs." },
  { title: "Technical support", terms: ["troubleshooting", "support", "documentation", "customer", "network", "windows", "linux"], next: "Practice describing one resolved issue from symptoms through verification." },
];

export function CareerGuidance() {
  const [results, setResults] = useState<typeof CAREER_PATHS[number][] | null>(null);
  const ready = useHydrated();

  function findPaths(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const skills = splitTerms(String(form.get("skills") || ""));
    const interest = String(form.get("interest") || "").toLowerCase();
    const ranked = CAREER_PATHS.map((path) => ({ path, score: path.terms.filter((term) => skills.includes(term) || interest.includes(term)).length }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.path.title.localeCompare(b.path.title))
      .map((item) => item.path);
    setResults(ranked);
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><BriefcaseBusiness size={20} aria-hidden="true" /></div><div><p className="eyebrow">CAREER PLANNING</p><h2>Career Guidance</h2><p>Explore role paths by matching skills you provide against transparent criteria.</p></div></header>
      <div className="scanner-layout"><section className="glass-panel scanner-form-panel"><p className="eyebrow">LOCAL ROLE MATCHING</p><h3>What are you interested in?</h3><form className="career-form" method="post" onSubmit={findPaths}><label className="scanner-field"><span>Skills and topics</span><textarea name="skills" required rows={5} maxLength={3000} placeholder="e.g. Python, Linux, incident response" /></label><label className="scanner-field"><span>Area of interest</span><input name="interest" maxLength={120} placeholder="e.g. cybersecurity, design, data" /></label><button className="analyze-button" type="submit" disabled={!ready}><BriefcaseBusiness size={16} aria-hidden="true" />Find role paths<ArrowRight size={15} aria-hidden="true" /></button></form></section>
        <section className="glass-panel career-result-panel" aria-live="polite"><p className="eyebrow">MATCHED PATHS</p>{!results ? <><h3>Start with your skills</h3><p>Results are based on exact keyword overlap with a small, transparent role catalog.</p></> : results.length ? <div className="career-path-list">{results.map((path)=><article key={path.title}><h3>{path.title}</h3><p>{path.next}</p></article>)}</div> : <><h3>No current matches</h3><p>Try broader skills or interests. This small role catalog is not a complete list of careers.</p></>}<p className="career-caveat">Suggestions are local and rule-based; no AI service, labor-market data, or job placement is involved.</p></section></div>
    </main>
  );
}