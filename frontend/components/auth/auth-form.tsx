"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";

export function AuthForm({ mode, initialNotice = "" }: { mode: "login" | "register"; initialNotice?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(initialNotice);
  const [pending, setPending] = useState(false);
  const registering = mode === "register";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setPending(true);

    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string; default_dashboard?: string };
      if (!response.ok) {
        setError(body.message || "Unable to complete this request.");
        return;
      }
      if (registering) {
        router.push("/login?registered=1");
        router.refresh();
      } else {
        const requestedNext = new URLSearchParams(window.location.search).get("next");
        const safeNext = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : null;
        const preferredDashboard = body.default_dashboard === "security_center" ? "/security-center" : "/dashboard";
        router.replace(safeNext || preferredDashboard);
        router.refresh();
      }
    } catch {
      setError("Unable to reach the authentication service.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-brand">
          <span className="auth-brand-mark"><ShieldCheck size={22} aria-hidden="true" /></span>
          <span>CYBERSHIELD <b>AI</b></span>
        </div>
        <p className="eyebrow">PERSONAL SECURITY SYSTEM</p>
        <h1 id="auth-title">{registering ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-copy">
          {registering
            ? "Set up your private command center for safer career opportunities."
            : "Sign in to review your personal security overview."}
        </p>

        <form className="auth-form" onSubmit={submit}>
          {registering && (
            <label>
              <span>Full name</span>
              <input name="name" autoComplete="name" required minLength={1} maxLength={150} />
            </label>
          )}
          <label>
            <span>Email address</span>
            <input name="email" type="email" autoComplete="email" required maxLength={320} />
          </label>
          <label>
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              required
              minLength={registering ? 12 : 1}
              maxLength={128}
              aria-describedby={registering ? "password-hint" : undefined}
            />
            {registering && <small id="password-hint">Use at least 12 characters.</small>}
          </label>
          {error && <p className="form-message form-message--error" role="alert">{error}</p>}
          {notice && <p className="form-message" role="status">{notice}</p>}
          <button className="auth-submit" type="submit" disabled={pending}>
            {pending ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : null}
            {pending ? "Please wait" : registering ? "Create account" : "Sign in"}
            {!pending && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>

        <p className="auth-switch">
          {registering ? "Already have an account? " : "New to CyberShield AI? "}
          <a href={registering ? "/login" : "/register"}>
            {registering ? "Sign in" : "Create an account"}
          </a>
        </p>
        <p className="auth-footnote">Your password is hashed before storage. Session tokens are kept in a protected, HttpOnly cookie.</p>
      </section>
      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-orbit auth-orbit--outer" />
        <div className="auth-orbit auth-orbit--inner" />
        <div className="auth-aside-core"><ShieldCheck size={46} strokeWidth={1.3} /></div>
        <span className="auth-aside-label">CAREER SAFETY / PERSONAL INTELLIGENCE</span>
      </aside>
    </main>
  );
}