"use client";

import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
import { ArrowRight, BadgeAlert, CircleHelp, FileClock, LoaderCircle, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { FraudResultPanel } from "@/components/fraud-detector/fraud-result-panel";
import { FraudScanInput, FraudScanResult } from "@/lib/fraud";

const MAX_CONTENT_LENGTH = 10_000;

export function FraudDetector() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [content, setContent] = useState("");
  const [result, setResult] = useState<FraudScanResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [lastPayload, setLastPayload] = useState<FraudScanInput | null>(null);
  const exceedsLimit = content.length > MAX_CONTENT_LENGTH;

  async function analyze(payload: FraudScanInput) {
    setError("");
    setResult(null);
    setPending(true);
    setLastPayload(payload);
    try {
      const response = await fetch("/api/fraud/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as FraudScanResult | { message?: string } | null;
      if (response.status === 401) {
        router.replace("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError((body && "message" in body && body.message) || "Unable to analyze this message right now.");
        return;
      }
      setResult(body as FraudScanResult);
    } catch {
      setError("Unable to analyze this message right now.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim()) {
      setError("Paste a message before analyzing.");
      return;
    }
    if (exceedsLimit) {
      setError("This message exceeds the 10,000 character limit. Shorten it before analyzing.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const payload: FraudScanInput = {
      content,
      company_name: String(form.get("company_name") || "").trim() || undefined,
      recruiter_name: String(form.get("recruiter_name") || "").trim() || undefined,
      recruiter_email: String(form.get("recruiter_email") || "").trim() || undefined,
      job_role: String(form.get("job_role") || "").trim() || undefined,
    };
    await analyze(payload);
  }

  function analyzeAnother() {
    setContent("");
    setResult(null);
    setError("");
    setLastPayload(null);
    formRef.current?.reset();
    contentRef.current?.focus();
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark fraud-heading-mark"><BadgeAlert size={20} aria-hidden="true" /></div><div><p className="eyebrow">MESSAGE & PAYMENT SAFETY</p><h2>Fraud Detector</h2><p>Review recruitment messages for suspicious payment and impersonation patterns.</p></div><Link className="scanner-history-link" href="/fraud-detector/history"><FileClock size={15} aria-hidden="true" />Scan history</Link></header>

      {!result && <div className="scanner-layout">
        <section className="glass-panel scanner-form-panel" aria-labelledby="fraud-form-heading">
          <div className="panel-heading"><div><p className="eyebrow">PRIVATE TEXT REVIEW</p><h3 id="fraud-form-heading">Review a suspicious message</h3></div><span className="scanner-private"><ShieldCheck size={14} aria-hidden="true" />YOUR ACCOUNT</span></div>
          <p className="scanner-intro">Paste the message as received. We look for patterns and explain what may need independent verification.</p>
          <form ref={formRef} onSubmit={submit} noValidate>
            <label className="scanner-field scanner-content-field" htmlFor="fraud-content"><span>Recruitment or payment message <b>REQUIRED</b></span><textarea id="fraud-content" ref={contentRef} name="content" value={content} onChange={(event) => setContent(event.target.value)} placeholder="Paste a recruiter message, job offer, payment request, or suspicious invitation here..." aria-describedby="fraud-character-count fraud-limit-message" aria-invalid={exceedsLimit} rows={9} /></label>
            <div className={`character-count${exceedsLimit ? " character-count--over" : ""}`} id="fraud-character-count" aria-live="polite"><span>{content.length.toLocaleString()} / {MAX_CONTENT_LENGTH.toLocaleString()} characters</span>{exceedsLimit && <span id="fraud-limit-message">Shorten the message to continue.</span>}</div>
            <div className="optional-fields-heading"><span>ADDITIONAL CONTEXT</span><small>OPTIONAL · USED FOR THIS CHECK</small></div>
            <div className="scanner-fields-grid"><label className="scanner-field"><span>Company name</span><input name="company_name" maxLength={200} autoComplete="organization" placeholder="Optional" /></label><label className="scanner-field"><span>Job role</span><input name="job_role" maxLength={200} placeholder="Optional" /></label><label className="scanner-field"><span>Recruiter name</span><input name="recruiter_name" maxLength={150} autoComplete="name" placeholder="Optional" /></label><label className="scanner-field"><span>Recruiter email</span><input name="recruiter_email" type="email" maxLength={320} autoComplete="email" placeholder="name@company.com" /></label></div>
            {error && <div className="scanner-error" role="alert"><CircleHelp size={17} aria-hidden="true" /><span>{error}</span>{lastPayload && <button type="button" onClick={() => analyze(lastPayload)}>Retry</button>}</div>}
            <button className="analyze-button" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />}{pending ? "Analyzing message..." : "Analyze message"}{!pending && <ArrowRight size={16} aria-hidden="true" />}</button>
          </form>
        </section>
        <aside className="scanner-context-column"><section className="glass-panel scanner-empty-panel fraud-empty-panel"><span className="scanner-empty-icon"><BadgeAlert size={20} aria-hidden="true" /></span><p className="eyebrow">READY WHEN YOU ARE</p><h3>Review a request before you act.</h3><p>Check recruitment, salary, payment, and personal-information requests for warning patterns.</p><div className="scanner-empty-divider" /><div className="scanner-method-note"><CircleHelp size={15} aria-hidden="true" /><span>This rule-based review can surface indicators, but it cannot identify a person or company as fraudulent.</span></div></section>{pending && <section className="glass-panel scan-loading" role="status" aria-live="polite"><span className="loading-orbit"><LoaderCircle size={21} aria-hidden="true" /></span><span><b>Analyzing the message</b><small>Checking patterns locally</small></span></section>}</aside>
      </div>}

      {result && <FraudResultPanel result={result} onScanAnother={analyzeAnother} />}
      <footer className="scanner-footer"><span>CYBERSHIELD AI / FRAUD ANALYSIS</span><span>A warning is not proof of fraud; verify details independently.</span></footer>
    </main>
  );
}