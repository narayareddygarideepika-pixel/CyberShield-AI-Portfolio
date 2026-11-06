"use client";

import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
import { ArrowRight, CircleHelp, Globe2, FileClock, LoaderCircle, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { PhishingResultPanel } from "@/components/phishing-scanner/phishing-result-panel";
import { PhishingScanResult } from "@/lib/phishing";

const MAX_URL_LENGTH = 2048;

export function PhishingScanner() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<PhishingScanResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [lastUrl, setLastUrl] = useState("");
  const exceedsLimit = url.length > MAX_URL_LENGTH;

  async function analyze(value: string) {
    setError("");
    setResult(null);
    setPending(true);
    setLastUrl(value);
    try {
      const response = await fetch("/api/phishing/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: value }),
      });
      const body = (await response.json().catch(() => null)) as PhishingScanResult | { message?: string } | null;
      if (response.status === 401) {
        router.replace("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError((body && "message" in body && body.message) || "Unable to analyze this URL right now.");
        return;
      }
      setResult(body as PhishingScanResult);
    } catch {
      setError("Unable to analyze this URL right now.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = url.trim();
    setError("");
    if (!value) {
      setError("Paste a suspicious HTTP or HTTPS URL before analyzing.");
      return;
    }
    if (exceedsLimit) {
      setError("This URL exceeds the 2,048 character limit. Shorten it before analyzing.");
      return;
    }
    await analyze(value);
  }

  function analyzeAnother() {
    setUrl("");
    setResult(null);
    setError("");
    setLastUrl("");
    formRef.current?.reset();
    urlInputRef.current?.focus();
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark phishing-heading-mark"><Globe2 size={20} aria-hidden="true" /></div>
        <div><p className="eyebrow">LINK DESTINATION SAFETY</p><h2>Phishing Scanner</h2><p>Inspect suspicious URLs for common phishing indicators.</p></div>
        <Link className="scanner-history-link" href="/phishing-scanner/history"><FileClock size={15} aria-hidden="true" />Scan history</Link>
      </header>

      {!result && (
        <div className="scanner-layout phishing-scanner-layout">
          <section className="glass-panel scanner-form-panel" aria-labelledby="phishing-form-heading">
            <div className="panel-heading"><div><p className="eyebrow">STATIC URL INSPECTION</p><h3 id="phishing-form-heading">Analyze a suspicious link</h3></div><span className="scanner-private"><ShieldCheck size={14} aria-hidden="true" />YOUR ACCOUNT</span></div>
            <p className="scanner-intro">Paste a URL from a message, email, social platform, or job listing. We inspect its structure only; we never open or fetch it.</p>
            <form ref={formRef} onSubmit={submit} noValidate>
              <label className="scanner-field phishing-url-field" htmlFor="phishing-url">
                <span>Suspicious URL <b>REQUIRED</b></span>
                <input
                  id="phishing-url"
                  ref={urlInputRef}
                  name="url"
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={MAX_URL_LENGTH}
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com/login"
                  aria-describedby="phishing-url-count phishing-url-note"
                  aria-invalid={exceedsLimit}
                  autoComplete="off"
                />
              </label>
              <div className={`character-count${exceedsLimit ? " character-count--over" : ""}`} id="phishing-url-count" aria-live="polite"><span>{url.length.toLocaleString()} / {MAX_URL_LENGTH.toLocaleString()} characters</span>{exceedsLimit && <span>Shorten the URL to continue.</span>}</div>
              <p className="phishing-input-note" id="phishing-url-note"><CircleHelp size={14} aria-hidden="true" />Use the link as text. Do not open it to check it.</p>
              {error && <div className="scanner-error" role="alert"><CircleHelp size={17} aria-hidden="true" /><span>{error}</span>{lastUrl && <button type="button" onClick={() => analyze(lastUrl)}>Retry</button>}</div>}
              <button className="analyze-button" type="submit" disabled={pending}>
                {pending ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />}
                {pending ? "Analyzing URL..." : "Analyze URL"}
                {!pending && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </form>
          </section>

          <aside className="scanner-context-column">
            <section className="glass-panel scanner-empty-panel phishing-empty-panel">
              <span className="scanner-empty-icon"><Globe2 size={20} aria-hidden="true" /></span>
              <p className="eyebrow">READY WHEN YOU ARE</p>
              <h3>Check a link before you trust it.</h3>
              <p>We inspect protocol, hostname, path, port, and query structure for patterns that may deserve a closer look.</p>
              <div className="scanner-empty-divider" />
              <div className="scanner-method-note"><ShieldCheck size={15} aria-hidden="true" /><span>No site requests, redirects, scripts, or external reputation services are used in this check.</span></div>
            </section>
            {pending && <section className="glass-panel scan-loading" role="status" aria-live="polite"><span className="loading-orbit"><LoaderCircle size={21} aria-hidden="true" /></span><span><b>Inspecting URL structure</b><small>Analysis stays local to this service</small></span></section>}
          </aside>
        </div>
      )}

      {result && <PhishingResultPanel result={result} onScanAnother={analyzeAnother} />}
      <footer className="scanner-footer"><span>CYBERSHIELD AI / PHISHING ANALYSIS</span><span>The submitted destination is never opened or fetched.</span></footer>
    </main>
  );
}