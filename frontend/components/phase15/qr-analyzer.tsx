"use client";

import { ChangeEvent, useRef, useState } from "react";
import { AlertTriangle, ExternalLink, LoaderCircle, QrCode, RotateCcw, ShieldCheck, Upload } from "lucide-react";

type QRURLAnalysis = {
  url: string;
  risk_level: string;
  risk_score: number;
  indicators: { title: string; severity: string; explanation: string }[];
  summary: string;
};

type QRDecodedContent = {
  content: string;
  content_type: string;
  urls: QRURLAnalysis[];
  warnings: string[];
};

type QRAnalysisResult = {
  filename: string;
  image_type: string;
  image_width: number;
  image_height: number;
  codes: QRDecodedContent[];
  message: string;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export function QRAnalyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<QRAnalysisResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] || null;
    setFile(selected);
    setResult(null);
    setError(selected && selected.size > MAX_FILE_SIZE ? "Images must be 5 MB or smaller." : "");
  }

  async function analyzeImage() {
    if (!file || file.size > MAX_FILE_SIZE) return;
    setPending(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/qr/analyze", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-File-Name": encodeURIComponent(file.name),
        },
        body: file,
        cache: "no-store",
      });
      const body = await response.json().catch(() => null) as QRAnalysisResult | { message?: string } | null;
      if (!response.ok || !body || !("codes" in body)) {
        setError((body && "message" in body && body.message) || "Unable to analyze this QR image.");
        return;
      }
      setResult(body as QRAnalysisResult);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch {
      setError("Unable to reach the QR analysis service.");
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
        <div className="scanner-heading-mark"><QrCode size={20} aria-hidden="true" /></div>
        <div>
          <p className="eyebrow">QR DESTINATION SAFETY</p>
          <h2>QR Security Analyzer</h2>
          <p>Decode QR images and inspect their destinations before you decide what to do.</p>
        </div>
      </header>

      <section className="glass-panel scanner-form-panel qr-upload-panel" aria-labelledby="qr-upload-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PRIVATE IN-MEMORY ANALYSIS</p>
            <h3 id="qr-upload-heading">Choose a QR image</h3>
          </div>
          <span className="history-count">PNG or JPEG · 5 MB max</span>
        </div>
        <p className="scanner-intro">The image is decoded for this request only. Destinations are analyzed as text; we never open, fetch, or link them.</p>
        <div className="file-upload-row">
          <label className="file-picker">
            <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" onChange={chooseFile} disabled={pending} aria-label="Choose a QR PNG or JPEG image" />
            <span>{file?.name || "Choose a PNG or JPEG QR image"}</span>
          </label>
          <button className="analyze-button qr-analyze-button" type="button" onClick={analyzeImage} disabled={!file || pending || file.size > MAX_FILE_SIZE}>
            {pending ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
            {pending ? "Analyzing QR..." : "Analyze QR"}
          </button>
          {(file || result) && <button className="icon-button" type="button" onClick={clearScan} disabled={pending} aria-label="Clear QR analysis"><RotateCcw size={15} aria-hidden="true" /></button>}
        </div>
        {error && <p className="scanner-error" role="alert">{error}</p>}
      </section>

      {pending && <p className="qr-loading" role="status"><LoaderCircle className="spin" size={16} aria-hidden="true" />Decoding image and inspecting contents...</p>}
      {result && (
        <section className="glass-panel history-panel qr-results" aria-live="polite" aria-label="QR analysis results">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">{result.image_type} · {result.image_width} × {result.image_height}</p>
              <h3>{result.codes.length} QR {result.codes.length === 1 ? "code" : "codes"} decoded</h3>
            </div>
            <span className="scanner-private"><ShieldCheck size={12} aria-hidden="true" />NOT STORED</span>
          </div>
          <p className="qr-method-note">{result.message}</p>
          <div className="qr-code-list">
            {result.codes.map((code, index) => (
              <article className="qr-code-result" key={`${code.content}-${index}`}>
                <p className="eyebrow">DECODED CONTENT · {code.content_type.toUpperCase()}</p>
                <pre className="qr-decoded-content">{code.content}</pre>
                {code.urls.map((url, urlIndex) => (
                  <section className="qr-url-result" key={`${url.url}-${urlIndex}`} aria-label={`URL ${urlIndex + 1} analysis`}>
                    <div className="qr-url-heading">
                      <ExternalLink size={14} aria-hidden="true" />
                      <b>Destination text · {url.risk_level} risk · {url.risk_score}/100</b>
                    </div>
                    <code>{url.url}</code>
                    <p>{url.summary}</p>
                    {url.indicators.length > 0 && <ul>{url.indicators.map((indicator, indicatorIndex) => <li key={`${indicator.title}-${indicatorIndex}`}><b>{indicator.title}</b><span>{indicator.explanation}</span></li>)}</ul>}
                  </section>
                ))}
                {code.warnings.map((warning) => <p className="qr-warning" key={warning}><AlertTriangle size={14} aria-hidden="true" />{warning}</p>)}
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}