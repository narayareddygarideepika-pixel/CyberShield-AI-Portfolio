"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, BrainCircuit, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";

type InterviewResponse = {
  action: "question" | "feedback";
  job_role: string;
  question: string | null;
  focus: string | null;
  overall_assessment: string | null;
  strengths: string[];
  improvements: string[];
  example_outline: string[];
};

export function AIInterviewCoach() {
  const [jobRole, setJobRole] = useState("");
  const [question, setQuestion] = useState<InterviewResponse | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<InterviewResponse | null>(null);
  const [pending, setPending] = useState<"question" | "feedback" | null>(null);
  const [error, setError] = useState("");

  async function requestAI(action: "question" | "feedback") {
    setPending(action);
    setError("");
    if (action === "question") setFeedback(null);
    try {
      const response = await fetch("/api/ai/interview-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          job_role: jobRole,
          ...(action === "feedback" ? { question: question?.question, answer } : {}),
        }),
        cache: "no-store",
      });
      const body = await response.json().catch(() => null) as InterviewResponse | { message?: string } | null;
      if (!response.ok || !body || !("action" in body)) {
        setError((body && "message" in body && body.message) || "The AI interview service is unavailable.");
        return;
      }
      if (action === "question") {
        setQuestion(body as InterviewResponse);
        setAnswer("");
        setFeedback(null);
      } else {
        setFeedback(body as InterviewResponse);
      }
    } catch {
      setError("Unable to reach the AI interview service.");
    } finally {
      setPending(null);
    }
  }

  function resetPractice() {
    setQuestion(null);
    setAnswer("");
    setFeedback(null);
    setError("");
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark"><BrainCircuit size={20} aria-hidden="true" /></div>
        <div>
          <p className="eyebrow">AI INTERVIEW PRACTICE</p>
          <h2>Interview Coach</h2>
          <p>Generate a role-specific question and receive constructive answer feedback.</p>
        </div>
      </header>

      <section className="glass-panel scanner-form-panel interview-role-panel" aria-labelledby="interview-role-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">TARGET ROLE</p>
            <h3 id="interview-role-heading">Set your practice context</h3>
          </div>
          {question && <button className="secondary-action" type="button" onClick={resetPractice} disabled={pending !== null}><RotateCcw size={14} aria-hidden="true" />New practice</button>}
        </div>
        <label className="scanner-field" htmlFor="interview-job-role"><span>Job role</span>
          <input id="interview-job-role" value={jobRole} onChange={(event) => { setJobRole(event.target.value); resetPractice(); }} maxLength={120} placeholder="e.g. Security analyst" disabled={pending !== null} />
        </label>
        <button className="analyze-button interview-action" type="button" onClick={() => requestAI("question")} disabled={!jobRole.trim() || pending !== null}>
          {pending === "question" ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
          {pending === "question" ? "Generating with AI..." : "Generate interview question"}
          {pending !== "question" && <ArrowRight size={15} aria-hidden="true" />}
        </button>
        {error && <p className="scanner-error" role="alert">{error}</p>}
        <p className="interview-provider-note"><AlertTriangle size={14} aria-hidden="true" />Your role and answer are sent to the server-configured AI provider for this request. The app does not save them. Do not include sensitive personal information.</p>
      </section>

      {pending && <p className="interview-loading" role="status"><LoaderCircle className="spin" size={16} aria-hidden="true" />{pending === "question" ? "Generating a role-specific question..." : "Reviewing your answer..."}</p>}
      {question && (
        <div className="interview-ai-grid" aria-live="polite">
          <section className="glass-panel interview-question-panel" aria-labelledby="generated-question-heading">
            <p className="eyebrow">GENERATED FOR {jobRole.toUpperCase()}</p>
            <h3 id="generated-question-heading">{question.question}</h3>
            {question.focus && <p className="interview-focus-note">Focus: {question.focus}</p>}
            <label className="scanner-field" htmlFor="interview-answer"><span>Your answer</span>
              <textarea id="interview-answer" value={answer} onChange={(event) => { setAnswer(event.target.value); setFeedback(null); }} rows={9} maxLength={8000} placeholder="Describe the situation, your actions, and the result." disabled={pending !== null} />
            </label>
            <div className="character-count"><span>Sent to the configured AI provider for feedback only</span><span>{answer.length.toLocaleString()} / 8,000</span></div>
            <button className="analyze-button interview-action" type="button" onClick={() => requestAI("feedback")} disabled={!answer.trim() || pending !== null}>
              {pending === "feedback" ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <BrainCircuit size={16} aria-hidden="true" />}
              {pending === "feedback" ? "Reviewing answer..." : "Get AI feedback"}
              {pending !== "feedback" && <ArrowRight size={15} aria-hidden="true" />}
            </button>
          </section>

          {feedback ? (
            <aside className="glass-panel interview-feedback-panel" aria-label="AI interview feedback">
              <p className="eyebrow">AI FEEDBACK · {feedback.job_role}</p>
              <h3>Answer review</h3>
              <p className="interview-assessment">{feedback.overall_assessment}</p>
              <div><h4>Strengths</h4><ul>{feedback.strengths.map((item) => <li key={item}>{item}</li>)}</ul></div>
              <div><h4>Ways to improve</h4><ul>{feedback.improvements.map((item) => <li key={item}>{item}</li>)}</ul></div>
              <div><h4>Possible structure</h4><ol>{feedback.example_outline.map((item) => <li key={item}>{item}</li>)}</ol></div>
              <p className="career-caveat">AI feedback can be incorrect or incomplete and does not predict an interview or hiring outcome.</p>
            </aside>
          ) : (
            <aside className="glass-panel interview-feedback-panel interview-feedback-empty">
              <p className="eyebrow">ANSWER FEEDBACK</p>
              <h3>Write your response</h3>
              <p>Submit your answer for role- and question-specific feedback, strengths, improvement suggestions, and a sample outline.</p>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}