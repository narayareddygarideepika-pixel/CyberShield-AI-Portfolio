"use client";

import { ChangeEvent, useRef, useState, useSyncExternalStore } from "react";
import { Download, LoaderCircle, Trash2, Upload } from "lucide-react";

import { StoredFileSummary } from "@/lib/stored-file";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

function formatFileSize(size: number) {
  return size < 1024 * 1024 ? `${Math.ceil(size / 1024)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileStorage({ initialFiles }: { initialFiles: StoredFileSummary[] }) {
  const [files, setFiles] = useState(initialFiles);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const ready = useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] || null;
    setSelectedFile(file);
    setError(file && file.size > MAX_FILE_SIZE ? "Files must be 5 MB or smaller." : "");
    setNotice("");
  }

  async function uploadFile() {
    if (!selectedFile || selectedFile.size > MAX_FILE_SIZE) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/files", {
        method: "POST",
        headers: { "Content-Type": selectedFile.type || "application/octet-stream", "X-File-Name": encodeURIComponent(selectedFile.name) },
        body: selectedFile,
      });
      const body = await response.json().catch(() => null) as StoredFileSummary | { message?: string } | null;
      if (!response.ok || !body || "message" in body) {
        setError((body && "message" in body && body.message) || "Unable to upload this file.");
        return;
      }
      setFiles((current) => [body as StoredFileSummary, ...current]);
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setNotice("File stored privately in your account.");
    } catch {
      setError("Unable to upload this file.");
    } finally {
      setPending(false);
    }
  }

  async function deleteFile(file: StoredFileSummary) {
    if (!window.confirm(`Delete ${file.filename}? This cannot be undone.`)) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/files/${file.id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Unable to delete this file right now.");
        return;
      }
      setFiles((current) => current.filter((item) => item.id !== file.id));
    } catch {
      setError("Unable to delete this file right now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><Upload size={20} aria-hidden="true" /></div><div><p className="eyebrow">PRIVATE FILES</p><h2>File Storage</h2><p>Files are stored in your account and served as downloads.</p></div></header>
      <section className="glass-panel history-panel" aria-labelledby="upload-heading">
        <div className="panel-heading"><div><p className="eyebrow">SUPPORTED FILES</p><h3 id="upload-heading">Upload a file</h3></div><span className="history-count">5 MB maximum</span></div>
        <div className="file-upload-row"><label className="file-picker"><input ref={inputRef} type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg" onChange={chooseFile} disabled={!ready || pending} aria-label="Choose a private file" /><span>{selectedFile?.name || "Choose a PDF, DOCX, TXT, PNG, or JPEG file"}</span></label><button className="analyze-button" type="button" onClick={uploadFile} disabled={!ready || pending || !selectedFile || selectedFile.size > MAX_FILE_SIZE}>{pending ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}{pending ? "Working..." : "Upload"}</button></div>
        {error && <p className="scanner-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
      </section>
      <section className="glass-panel history-panel file-list-panel" aria-labelledby="stored-files-heading">
        <div className="panel-heading"><div><p className="eyebrow">ACCOUNT STORAGE</p><h3 id="stored-files-heading">Stored files</h3></div><span className="history-count">{files.length} {files.length === 1 ? "file" : "files"}</span></div>
        {files.length === 0 ? <div className="history-empty"><h3>No files stored</h3><p>Your private uploads will be listed here.</p></div> : <ul className="stored-file-list">{files.map((file)=><li key={file.id}><span className="stored-file-mark">{file.filename.split(".").pop()?.toUpperCase()}</span><span className="stored-file-copy"><b>{file.filename}</b><small>{formatFileSize(file.size_bytes)} · {new Intl.DateTimeFormat("en",{dateStyle:"medium"}).format(new Date(file.created_at))}</small></span><a className="icon-button" href={`/api/files/${file.id}/download`} aria-label={`Download ${file.filename}`}><Download size={16} aria-hidden="true" /></a><button className="icon-button stored-file-delete" type="button" onClick={()=>deleteFile(file)} disabled={!ready || pending} aria-label={`Delete ${file.filename}`}><Trash2 size={16} aria-hidden="true" /></button></li>)}</ul>}
      </section>
    </main>
  );
}