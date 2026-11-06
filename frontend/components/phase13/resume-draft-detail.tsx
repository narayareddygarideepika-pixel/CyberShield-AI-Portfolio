import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

import { ResumeDraftRecord } from "@/lib/resume-drafts";

export function ResumeDraftDetail({ draft }: { draft: ResumeDraftRecord }) {
  const content = draft.content;
  return (
    <main className="scanner-content">
      <header className="scanner-page-heading"><div className="scanner-heading-mark"><Printer size={20} aria-hidden="true" /></div><div><p className="eyebrow">SAVED RESUME</p><h2>{draft.title}</h2><p>Private to your account.</p></div><Link className="scanner-history-link" href="/resume-builder/history"><ArrowLeft size={14} aria-hidden="true" />Draft history</Link></header>
      <section className="glass-panel resume-preview-panel resume-detail-panel"><article className="resume-document"><h3>{content.name}</h3><p className="resume-contact">{[content.email,content.phone,content.location].filter(Boolean).join(" · ")}</p>{content.summary&&<section><h4>Summary</h4><p>{content.summary}</p></section>}{content.skills&&<section><h4>Skills</h4><p>{content.skills}</p></section>}{content.experience&&<section><h4>Experience</h4><p>{content.experience}</p></section>}{content.education&&<section><h4>Education</h4><p>{content.education}</p></section>}</article></section>
      <div className="result-actions"><button className="secondary-action" type="button" onClick={()=>window.print()}><Printer size={14} aria-hidden="true" />Print / Save as PDF</button><Link className="primary-action" href="/resume-builder/history">Back to draft history<ArrowLeft size={14} aria-hidden="true" /></Link></div>
    </main>
  );
}