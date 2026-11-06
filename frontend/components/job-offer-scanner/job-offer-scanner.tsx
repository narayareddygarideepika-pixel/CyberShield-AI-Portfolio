"use client";

import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
import { ArrowRight, BriefcaseBusiness, CircleHelp, FileClock, LoaderCircle, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { ScanResultPanel } from "@/components/job-offer-scanner/scan-result-panel";
import { JobOfferInput, JobOfferScanResult } from "@/lib/job-offers";

const MAX_CONTENT_LENGTH = 10_000;

export function JobOfferScanner() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [content, setContent] = useState("");
  const [result, setResult] = useState<JobOfferScanResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [lastPayload, setLastPayload] = useState<JobOfferInput | null>(null);
  const exceedsLimit = content.length > MAX_CONTENT_LENGTH;

  async function analyze(payload: JobOfferInput) {
    setError("");
    setResult(null);
    setPending(true);
    setLastPayload(payload);
    try {
      const response = await fetch("/api/job-offers/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as JobOfferScanResult | { message?: string } | null;
      if (response.status === 401) {
        router.replace("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError((body && "message" in body && body.message) || "Unable to analyze this offer right now.");
        return;
      }
      setResult(body as JobOfferScanResult);
    } catch {
      setError("Unable to analyze this offer right now.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!content.trim()) {
      setError("Paste a job or internship message before analyzing.");
      return;
    }
    if (exceedsLimit) {
      setError("This message is over the 10,000 character limit. Shorten it before analyzing.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const payload: JobOfferInput = {
      content,
      company_name: String(form.get("company_name") || "").trim() || undefined,
      recruiter_name: String(form.get("recruiter_name") || "").trim() || undefined,
      recruiter_email: String(form.get("recruiter_email") || "").trim() || undefined,
      company_website: String(form.get("company_website") || "").trim() || undefined,
      job_role: String(form.get("job_role") || "").trim() || undefined,
    };
    await analyze(payload);
  }

  function scanAnother() {
    setContent("");
    setResult(null);
    setError("");
    setLastPayload(null);
    formRef.current?.reset();
    contentRef.current?.focus();
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark"><BriefcaseBusiness size={20} aria-hidden="true" /></div>
        <div><p className="eyebrow">CAREER OPPORTUNITY SAFETY</p><h2>Job Offer Scanner</h2><p>Analyze job and internship messages for recruitment scam indicators.</p></div>
        <Link className="scanner-history-link" href="/job-offer-scanner/history"><FileClock size={15} aria-hidden="true" />Scan history</Link>
      </header>

      {!result && (
        <div className="scanner-layout">
          <section className="glass-panel scanner-form-panel" aria-labelledby="offer-form-heading">
            <div className="panel-heading"><div><p className="eyebrow">PRIVATE TEXT REVIEW</p><h3 id="offer-form-heading">Review a message</h3></div><span className="scanner-private"><ShieldCheck size={14} aria-hidden="true" />YOUR ACCOUNT</span></div>
            <p className="scanner-intro">Paste the message as received. We look for patterns and explain what may need independent verification.</p>
            <form id="job-offer-form" ref={formRef} onSubmit={submit} noValidate>
              <label className="scanner-field scanner-content-field" htmlFor="offer-content">
                <span>Job or internship message <b>REQUIRED</b></span>
                <textarea
                  id="offer-content"
                  ref={contentRef}
                  name="content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="Paste a job offer, internship message, recruiter message, WhatsApp message, email, or training invitation here..."
                  aria-describedby="offer-character-count offer-limit-message"
                  aria-invalid={exceedsLimit}
                  rows={9}
                />
              </label>
              <div className={`character-count${exceedsLimit ? " character-count--over" : ""}`} id="offer-character-count" aria-live="polite">
                <span>{content.length.toLocaleString()} / {MAX_CONTENT_LENGTH.toLocaleString()} characters</span>
                {exceedsLimit && <span id="offer-limit-message">Shorten the message to continue.</span>}
              </div>

              <div className="optional-fields-heading"><span>ADDITIONAL CONTEXT</span><small>OPTIONAL · USED FOR THIS CHECK</small></div>
              <div className="scanner-fields-grid">
                <label className="scanner-field"><span>Company name</span><input name="company_name" maxLength={200} autoComplete="organization" placeholder="e.g. Northstar Labs" /></label>
                <label className="scanner-field"><span>Job role</span><input name="job_role" maxLength={200} placeholder="e.g. Software Intern" /></label>
                <label className="scanner-field"><span>Recruiter name</span><input name="recruiter_name" maxLength={150} autoComplete="name" placeholder="Optional" /></label>
                <label className="scanner-field"><span>Recruiter email</span><input name="recruiter_email" type="email" maxLength={320} autoComplete="email" placeholder="name@company.com" /></label>
                <label className="scanner-field scanner-field--wide"><span>Company website</span><input name="company_website" maxLength={2048} type="url" placeholder="https://company.example" /></label>
              </div>

              {error && <div className="scanner-error" role="alert"><CircleHelp size={17} aria-hidden="true" /><span>{error}</span>{lastPayload && <button type="button" onClick={() => analyze(lastPayload)}>Retry</button>}</div>}
              <button className="analyze-button" type="submit" disabled={pending}>
                {pending ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />}
                {pending ? "Analyzing offer..." : "Analyze offer"}
                {!pending && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </form>
          </section>

          <aside className="scanner-context-column">
            <section className="glass-panel scanner-empty-panel">
              <span className="scanner-empty-icon"><ShieldCheck size={20} aria-hidden="true" /></span>
              <p className="eyebrow">READY WHEN YOU ARE</p>
              <h3>Ready to analyze your first opportunity.</h3>
              <p>Paste a job offer, internship message, or recruiter message to check for common security and recruitment warning signs.</p>
              <div className="scanner-empty-divider" />
              <div className="scanner-method-note"><CircleHelp size={15} aria-hidden="true" /><span>This is a rule-based text check. A warning is not proof of fraud, and no warning is not proof of legitimacy.</span></div>
            </section>
            {pending && (
              <section className="glass-panel scan-loading" role="status" aria-live="polite">
                <span className="loading-orbit"><LoaderCircle size={21} aria-hidden="true" /></span>
                <span><b>Analyzing your message</b><small>Checking text patterns locally</small></span>
              </section>
            )}
          </aside>
        </div>
      )}

      {result && <ScanResultPanel result={result} onScanAnother={scanAnother} />}

      <footer className="scanner-footer"><span>CYBERSHIELD AI / JOB OFFER ANALYSIS</span><span>Your message is analyzed without external AI services.</span></footer>
    </main>
  );
}