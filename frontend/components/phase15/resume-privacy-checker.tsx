"use client";

import { ChangeEvent, useRef, useState } from "react";
import { AlertTriangle, FileSearch, LoaderCircle, RotateCcw, ShieldCheck, Upload } from "lucide-react";

type PrivacyFinding = {
  category: string;
  label: string;
  excerpt: string;
  match_start: number;
  match_end: number;
};

type PrivacyResult = {
  filename: string;
  file_type: string;
  page_count: number;
  characters_scanned: number;
  findings: PrivacyFinding[];
  suggestions: string[];
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function renderHighlight(finding: PrivacyFinding) {
  const start = Math.max(0, Math.min(finding.match_start, finding.excerpt.length));
  const end = Math.max(start, Math.min(finding.match_end, finding.excerpt.length));
  return <>{finding.excerpt.slice(0, start)}<mark>{finding.excerpt.slice(start, end)}</mark>{finding.excerpt.slice(end)}</>;
}

export function ResumePrivacyChecker() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<PrivacyResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] || null;
    setFile(selected);
    setResult(null);
    setError("");
    if (selected && selected.size > MAX_FILE_SIZE) setError("Files must be 5 MB or smaller.");
  }

  async function analyzeResume() {
    if (!file || file.size > MAX_FILE_SIZE) return;
    setPending(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/privacy-checks/analyze", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-File-Name": encodeURIComponent(file.name),
        },
        body: file,
        cache: "no-store",
      });
      const body = await response.json().catch(() => null) as PrivacyResult | { message?: string } | null;
      if (!response.ok || !body || "message" in body) {
        setError((body && "message" in body && body.message) || "Unable to scan this resume.");
        return;
      }
      setResult(body as PrivacyResult);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch {
      setError("Unable to reach the resume privacy service.");
    } finally {
      setPending(false);
    }
  }

  function clearScan() {
    setFile(null);
    setResult(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark"><FileSearch size={20} aria-hidden="true" /></div>
        <div>
          <p className="eyebrow">RESUME DATA SAFETY</p>
          <h2>Resume Privacy Checker</h2>
          <p>Find common personal-information patterns before sharing a resume.</p>
        </div>
      </header>

      <section className="glass-panel scanner-form-panel privacy-upload-panel" aria-labelledby="privacy-upload-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PRIVATE IN-MEMORY SCAN</p>
            <h3 id="privacy-upload-heading">Choose a resume</h3>
          </div>
          <span className="history-count">PDF or DOCX · 5 MB max</span>
        </div>
        <p className="scanner-intro">The file is parsed in memory and discarded after scanning. Only short finding excerpts remain on screen until you clear them or leave this page.</p>
        <div className="file-upload-row">
          <label className="file-picker">
            <input ref={inputRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={chooseFile} disabled={pending} aria-label="Choose a resume PDF or DOCX" />
            <span>{file?.name || "Choose a PDF or DOCX resume"}</span>
          </label>
          <button className="analyze-button privacy-analyze-button" type="button" onClick={analyzeResume} disabled={!file || pending || file.size > MAX_FILE_SIZE}>
            {pending ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
            {pending ? "Scanning in memory..." : "Scan resume"}
          </button>
          {(file || result) && <button className="icon-button" type="button" onClick={clearScan} disabled={pending} aria-label="Clear resume scan"><RotateCcw size={15} aria-hidden="true" /></button>}
        </div>
        {error && <p className="scanner-error" role="alert">{error}</p>}
      </section>

      {result && (
        <div className="privacy-results" aria-live="polite">
          <section className="glass-panel history-panel privacy-findings-panel" aria-labelledby="privacy-findings-heading">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">SCAN COMPLETE · {result.file_type} · {result.page_count} {result.page_count === 1 ? "PAGE" : "PAGES"}</p>
                <h3 id="privacy-findings-heading">{result.findings.length ? `${result.findings.length} possible finding${result.findings.length === 1 ? "" : "s"}` : "No matching patterns found"}</h3>
              </div>
              <span className="scanner-private"><ShieldCheck size={12} aria-hidden="true" />NOT STORED</span>
            </div>
            <p className="privacy-scan-meta">{result.filename} · {result.characters_scanned.toLocaleString()} text characters checked</p>
            {result.findings.length ? (
              <ul className="privacy-finding-list">
                {result.findings.map((finding, index) => (
                  <li key={`${finding.category}-${index}`}>
                    <div className="privacy-finding-label"><AlertTriangle size={14} aria-hidden="true" /><b>{finding.label}</b></div>
                    <p className="privacy-finding-excerpt">...{renderHighlight(finding)}...</p>
                  </li>
                ))}
              </ul>
            ) : <p className="scanner-intro">No common email, phone, ID, date-of-birth, or street-address patterns were detected. This does not guarantee the document is free of sensitive information.</p>}
          </section>

          <section className="glass-panel history-panel privacy-suggestions-panel" aria-labelledby="privacy-suggestions-heading">
            <p className="eyebrow">BEFORE SHARING</p>
            <h3 id="privacy-suggestions-heading">Privacy suggestions</h3>
            <ul>{result.suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ul>
            <p className="career-caveat">Automated checks can miss context and produce false positives. Review each highlighted excerpt yourself.</p>
          </section>
        </div>
      )}
    </main>
  );
}