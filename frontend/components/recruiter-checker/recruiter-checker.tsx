"use client";

import Link from "next/link";
import { FormEvent, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, CircleHelp, FileClock, LoaderCircle, ShieldCheck, UserRoundCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { RecruiterResultPanel } from "@/components/recruiter-checker/recruiter-result-panel";
import { RecruiterCheckInput, RecruiterCheckResult } from "@/lib/recruiter";

const MAX_MESSAGE_LENGTH = 10_000;
const subscribeToNothing = () => () => {};
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

function subscribeToRecruiterMessage(onStoreChange: () => void) {
  const textarea = document.getElementById("recruiter-message");
  if (!textarea) return () => {};
  textarea.addEventListener("input", onStoreChange);
  return () => textarea.removeEventListener("input", onStoreChange);
}

function getRecruiterMessageLengthSnapshot() {
  const textarea = document.getElementById("recruiter-message") as HTMLTextAreaElement | null;
  return textarea?.value.length ?? 0;
}

const getServerRecruiterMessageLengthSnapshot = () => 0;

export function RecruiterChecker() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<RecruiterCheckResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [lastInput, setLastInput] = useState<RecruiterCheckInput | null>(null);
  const ready = useSyncExternalStore(subscribeToNothing, getHydratedSnapshot, getServerHydratedSnapshot);
  const messageLength = useSyncExternalStore(
    subscribeToRecruiterMessage,
    getRecruiterMessageLengthSnapshot,
    getServerRecruiterMessageLengthSnapshot,
  );
  const exceedsLimit = messageLength > MAX_MESSAGE_LENGTH;

  async function check(input: RecruiterCheckInput) {
    setError("");
    setResult(null);
    setPending(true);
    setLastInput(input);
    try {
      const response = await fetch("/api/recruiters/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = (await response.json().catch(() => null)) as RecruiterCheckResult | { message?: string } | null;
      if (response.status === 401) {
        router.replace("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError((body && "message" in body && body.message) || "Unable to check these details right now.");
        return;
      }
      setResult(body as RecruiterCheckResult);
    } catch {
      setError("Unable to check these details right now.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submittedMessage = String(form.get("message") || "").trim();
    const input: RecruiterCheckInput = {
      recruiter_name: String(form.get("recruiter_name") || "").trim() || undefined,
      email: String(form.get("email") || "").trim() || undefined,
      phone: String(form.get("phone") || "").trim() || undefined,
      company: String(form.get("company") || "").trim() || undefined,
      website: String(form.get("website") || "").trim() || undefined,
      message: submittedMessage || undefined,
    };
    if (!Object.values(input).some(Boolean)) {
      setError("Provide at least one recruiter, company, website, or message detail.");
      return;
    }
    if (submittedMessage.length > MAX_MESSAGE_LENGTH) {
      setError("This message exceeds the 10,000 character limit. Shorten it before checking.");
      return;
    }
    await check(input);
  }

  function checkAnother() {
    setResult(null);
    setError("");
    setLastInput(null);
    formRef.current?.reset();
    messageRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
    messageRef.current?.focus();
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark recruiter-heading-mark"><UserRoundCheck size={20} aria-hidden="true" /></div><div><p className="eyebrow">IDENTITY & COMPANY REVIEW</p><h2>Recruiter Checker</h2><p>Review recruiter and company details before sharing information.</p></div><Link className="scanner-history-link" href="/recruiter-checker/history"><FileClock size={15} aria-hidden="true"/>Check history</Link></header>

      {!result&&<div className="scanner-layout">
        <section className="glass-panel scanner-form-panel" aria-labelledby="recruiter-form-heading"><div className="panel-heading"><div><p className="eyebrow">INDEPENDENT VERIFICATION</p><h3 id="recruiter-form-heading">Review supplied details</h3></div><span className="scanner-private"><ShieldCheck size={14} aria-hidden="true"/>YOUR ACCOUNT</span></div><p className="scanner-intro">Add any details you have. The message stays transient; submitted contact fields are saved with your check.</p>
          <form ref={formRef} method="post" onSubmit={submit} noValidate>
            <div className="scanner-fields-grid recruiter-fields-grid"><label className="scanner-field"><span>Recruiter name</span><input name="recruiter_name" maxLength={200} autoComplete="name" placeholder="Optional"/></label><label className="scanner-field"><span>Company</span><input name="company" maxLength={200} autoComplete="organization" placeholder="Optional"/></label><label className="scanner-field"><span>Recruiter email</span><input name="email" type="email" maxLength={320} autoComplete="email" placeholder="name@company.com"/></label><label className="scanner-field"><span>Phone</span><input name="phone" type="tel" maxLength={50} autoComplete="tel" placeholder="Optional"/></label><label className="scanner-field scanner-field--wide"><span>Company website</span><input name="website" type="url" maxLength={2048} placeholder="https://company.example"/></label></div>
            <label className="scanner-field scanner-content-field recruiter-message-field" htmlFor="recruiter-message"><span>Recruiter or company message <small>OPTIONAL</small></span><textarea id="recruiter-message" ref={messageRef} name="message" defaultValue="" placeholder="Paste a message if you want its wording checked for payment, pressure, sensitive-information, or link indicators..." aria-describedby="recruiter-message-count" aria-invalid={exceedsLimit} rows={6}/></label>
            <div className={`character-count${exceedsLimit?" character-count--over":""}`} id="recruiter-message-count" aria-live="polite"><span>{messageLength.toLocaleString()} / {MAX_MESSAGE_LENGTH.toLocaleString()} characters</span>{exceedsLimit&&<span>Shorten the message to continue.</span>}</div>
            {error&&<div className="scanner-error" role="alert"><CircleHelp size={17} aria-hidden="true"/><span>{error}</span>{lastInput&&<button type="button" onClick={()=>check(lastInput)}>Retry</button>}</div>}
            <button className="analyze-button" type="submit" disabled={!ready || pending}>{pending?<LoaderCircle className="spin" size={17} aria-hidden="true"/>:<ShieldCheck size={17} aria-hidden="true"/>}{pending?"Reviewing details...":"Check recruiter"}{ready&&!pending&&<ArrowRight size={16} aria-hidden="true"/>}</button>
          </form>
        </section>
        <aside className="scanner-context-column"><section className="glass-panel scanner-empty-panel recruiter-empty-panel"><span className="scanner-empty-icon"><UserRoundCheck size={20} aria-hidden="true"/></span><p className="eyebrow">VERIFY, DON&apos;T ASSUME</p><h3>Information not verified yet.</h3><p>We compare supplied details and look for message indicators. We do not contact recruiters, search private data, or declare a person fraudulent.</p><div className="scanner-empty-divider"/><div className="scanner-method-note"><CircleHelp size={15} aria-hidden="true"/><span>Legitimate organizations may use multiple domains or messaging channels. Confirm details independently.</span></div></section>{pending&&<section className="glass-panel scan-loading" role="status" aria-live="polite"><span className="loading-orbit"><LoaderCircle size={21} aria-hidden="true"/></span><span><b>Reviewing details</b><small>Static consistency checks only</small></span></section>}</aside>
      </div>}
      {result&&<RecruiterResultPanel result={result} onCheckAnother={checkAnother}/>}
      <footer className="scanner-footer"><span>CYBERSHIELD AI / RECRUITER REVIEW</span><span>No person is contacted or externally searched.</span></footer>
    </main>
  );
}