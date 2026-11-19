"use client";

import { ChangeEvent, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle, RotateCcw, ScanEye, ShieldCheck, Upload } from "lucide-react";

type ImageDetectionResult = {
  filename: string;
  prediction: "Real" | "AI-generated";
  prediction_scores: { ai_generated: number; real: number };
  confidence_estimate: number;
  detector_id: string;
  detector_revision: string;
  explanation: string;
  limitation: string;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function percentage(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

export function AIImageDetector() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImageDetectionResult | null>(null);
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
      const response = await fetch("/api/image-detection/analyze", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-File-Name": encodeURIComponent(file.name),
        },
        body: file,
        cache: "no-store",
      });
      const body = await response.json().catch(() => null) as ImageDetectionResult | { message?: string } | null;
      if (!response.ok || !body || !("prediction_scores" in body)) {
        setError((body && "message" in body && body.message) || "Unable to analyze this image.");
        return;
      }
      setResult(body as ImageDetectionResult);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch {
      setError("Unable to reach the image detection service.");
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

  const aiScore = result?.prediction_scores.ai_generated ?? 0;
  const realScore = result?.prediction_scores.real ?? 0;

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark"><ScanEye size={20} aria-hidden="true" /></div>
        <div>
          <p className="eyebrow">IMAGE ORIGIN ESTIMATE</p>
          <h2>AI Image Detector</h2>
          <p>Run a research model on an image and review both class scores.</p>
        </div>
      </header>

      <section className="glass-panel scanner-form-panel image-detector-upload-panel" aria-labelledby="image-upload-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PRIVATE IN-MEMORY ANALYSIS</p>
            <h3 id="image-upload-heading">Choose an image</h3>
          </div>
          <span className="history-count">PNG, JPEG, or WebP · 5 MB max</span>
        </div>
        <p className="scanner-intro">Image bytes are sent to the authenticated backend model for this request only; files and results are not saved.</p>
        <div className="file-upload-row">
          <label className="file-picker">
            <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" onChange={chooseFile} disabled={pending} aria-label="Choose an image for AI detection" />
            <span>{file?.name || "Choose a PNG, JPEG, or WebP image"}</span>
          </label>
          <button className="analyze-button image-detector-button" type="button" onClick={analyzeImage} disabled={!file || pending || file.size > MAX_FILE_SIZE}>
            {pending ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
            {pending ? "Analyzing with model..." : "Analyze image"}
          </button>
          {(file || result) && <button className="icon-button" type="button" onClick={clearScan} disabled={pending} aria-label="Clear image analysis"><RotateCcw size={15} aria-hidden="true" /></button>}
        </div>
        {error && <p className="scanner-error" role="alert">{error}</p>}
      </section>

      {pending && <p className="image-detector-loading" role="status"><LoaderCircle className="spin" size={16} aria-hidden="true" />The CPU model is analyzing this image...</p>}
      {result && (
        <section className="glass-panel history-panel image-detector-results" aria-live="polite" aria-label="AI image detection result">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">MODEL ESTIMATE · {result.filename}</p>
              <h3>{result.prediction}</h3>
            </div>
            <span className={`image-prediction-tag${result.prediction === "AI-generated" ? " image-prediction-tag--ai" : " image-prediction-tag--real"}`}>
              <ScanEye size={13} aria-hidden="true" />{result.prediction}
            </span>
          </div>
          <p className="image-confidence-note">Highest model score: {percentage(result.confidence_estimate)} · uncalibrated estimate, not a probability of authenticity</p>
          <div className="image-score-list" aria-label="Model output scores">
            <div className="image-score-row">
              <div><span>AI-generated score</span><b>{percentage(aiScore)}</b></div>
              <div className="image-score-track" role="progressbar" aria-label="AI-generated score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(aiScore * 100)}><span className="image-score-fill image-score-fill--ai" style={{ width: percentage(aiScore) }} /></div>
            </div>
            <div className="image-score-row">
              <div><span>Real score</span><b>{percentage(realScore)}</b></div>
              <div className="image-score-track" role="progressbar" aria-label="Real score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(realScore * 100)}><span className="image-score-fill image-score-fill--real" style={{ width: percentage(realScore) }} /></div>
            </div>
          </div>
          <p className="image-model-note"><ShieldCheck size={14} aria-hidden="true" />{result.detector_id} · revision {result.detector_revision.slice(0, 8)}</p>
          <p className="image-detector-caveat"><AlertTriangle size={15} aria-hidden="true" /><span>{result.explanation} {result.limitation} Use provenance, metadata, and independent verification for consequential decisions.</span></p>
        </section>
      )}
    </main>
  );
}