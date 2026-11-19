"use client";

import { useState } from "react";
import { Check, KeyRound, RotateCcw, ShieldCheck, X } from "lucide-react";

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "passw0rd", "123456", "12345678", "123456789",
  "1234567890", "123123", "111111", "000000", "qwerty", "qwerty123", "admin", "admin123",
  "letmein", "welcome", "welcome1", "monkey", "dragon", "iloveyou", "football", "baseball",
  "abc123", "sunshine", "princess", "trustno1", "changeme",
]);

const COMMON_PATTERN = /^(?:password|passw0rd|qwerty|admin|welcome|letmein|iloveyou|monkey|dragon|football|baseball|abc123|sunshine|princess|trustno1|changeme)[\W_]*\d*[\W_]*$/i;
const SEQUENTIAL_PATTERN = /(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|defg|qwerty|asdf)/i;

type PasswordCheck = {
  strength: "Weak" | "Fair" | "Strong";
  score: number;
  common: boolean;
  checks: { label: string; passed: boolean }[];
  suggestions: string[];
};

function analyzePassword(password: string): PasswordCheck {
  const normalized = password.toLowerCase();
  const lowerAndUpper = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbolOrSpace = /[^A-Za-z0-9]/.test(password);
  const hasSequentialPattern = SEQUENTIAL_PATTERN.test(password) || /(.)\1{3,}/i.test(password);
  const common = COMMON_PASSWORDS.has(normalized) || COMMON_PATTERN.test(password);
  const checks = [
    { label: "At least 12 characters", passed: password.length >= 12 },
    { label: "At least 16 characters for extra margin", passed: password.length >= 16 },
    { label: "Uppercase and lowercase letters", passed: lowerAndUpper },
    { label: "Includes a number", passed: hasNumber },
    { label: "Includes a symbol or space", passed: hasSymbolOrSpace },
    { label: "Avoids common or repeated sequences", passed: !common && !hasSequentialPattern },
  ];
  const score = checks.filter((check) => check.passed).length;
  const strength = common || hasSequentialPattern || password.length < 8
    ? "Weak"
    : score >= 5 && password.length >= 12
      ? "Strong"
      : "Fair";
  const suggestions: string[] = [];

  if (common) suggestions.push("Avoid common passwords and predictable word-plus-number patterns.");
  if (password.length < 12) suggestions.push("Use at least 12 characters; a longer passphrase is easier to remember and harder to guess.");
  else if (password.length < 16) suggestions.push("Consider a longer passphrase for more margin against guessing.");
  if (!lowerAndUpper) suggestions.push("Mix uppercase and lowercase letters, or use several unrelated words.");
  if (!hasNumber) suggestions.push("Add a number that is not an obvious sequence or date.");
  if (!hasSymbolOrSpace) suggestions.push("Add a symbol or use spaces between unrelated words.");
  if (hasSequentialPattern && !common) suggestions.push("Avoid repeated characters and keyboard or counting sequences.");
  if (strength === "Strong") suggestions.push("Use a unique password for this account and keep it in a password manager.");

  return { strength, score, common, checks, suggestions };
}

export function PasswordChecker() {
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<PasswordCheck | null>(null);
  const isEmpty = password.length === 0 || password.trim().length === 0;
  const progress = result ? Math.max(12, Math.round((result.score / 6) * 100)) : 0;

  function checkStrength() {
    if (isEmpty) return;
    setResult(analyzePassword(password));
  }

  function clearPassword() {
    setPassword("");
    setResult(null);
  }

  return (
    <main className="scanner-content">
      <header className="scanner-page-heading">
        <div className="scanner-heading-mark"><KeyRound size={20} aria-hidden="true" /></div>
        <div>
          <p className="eyebrow">ACCOUNT SAFETY</p>
          <h2>Password Security Checker</h2>
          <p>Estimate password strength without sending it to a server.</p>
        </div>
      </header>

      <div className="scanner-layout password-checker-layout">
        <section className="glass-panel scanner-form-panel" aria-labelledby="password-checker-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">PRIVATE LOCAL CHECK</p>
              <h3 id="password-checker-heading">Check a password</h3>
            </div>
            <span className="scanner-private"><ShieldCheck size={12} aria-hidden="true" />THIS DEVICE ONLY</span>
          </div>
          <p className="scanner-intro">Your input is evaluated in this browser. It is not submitted, stored, or logged.</p>
          <label className="scanner-field" htmlFor="password-checker-input">
            <span>Password</span>
            <input
              id="password-checker-input"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.currentTarget.value);
                setResult(null);
              }}
              autoComplete="off"
              spellCheck={false}
              maxLength={128}
              aria-describedby="password-checker-length password-checker-privacy"
            />
          </label>
          <div className="character-count" id="password-checker-length">
            <span>Up to 128 characters</span>
            <span>{password.length} / 128</span>
          </div>
          <p className="password-checker-privacy" id="password-checker-privacy">Do not enter a password you currently use if you are uncomfortable checking it on this device.</p>
          <div className="password-checker-actions">
            <button className="analyze-button" type="button" onClick={checkStrength} disabled={isEmpty}>
              <KeyRound size={16} aria-hidden="true" />Check strength
            </button>
            <button className="secondary-action" type="button" onClick={clearPassword} disabled={isEmpty}>
              <RotateCcw size={14} aria-hidden="true" />Clear
            </button>
          </div>
        </section>

        <aside className="glass-panel career-result-panel password-result-panel" aria-live="polite" aria-label="Password strength results">
          <p className="eyebrow">STRENGTH ESTIMATE</p>
          {!result ? (
            <>
              <h3>Your result will appear here</h3>
              <p>Length, character variety, common passwords, and predictable sequences are checked locally.</p>
            </>
          ) : (
            <>
              <div className="password-strength-heading">
                <h3>{result.strength}</h3>
                <span className={`password-strength-tag password-strength-tag--${result.strength.toLowerCase()}`}>{result.strength} estimate</span>
              </div>
              <div
                className="password-strength-meter"
                role="progressbar"
                aria-label="Password strength estimate"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <span className={`password-strength-meter-fill password-strength-meter-fill--${result.strength.toLowerCase()}`} style={{ width: `${progress}%` }} />
              </div>
              {result.common && <p className="password-common-warning" role="status">This matches a common or predictable password pattern.</p>}
              <div className="password-check-list" aria-label="Password checks">
                {result.checks.map((check) => (
                  <p key={check.label} className={check.passed ? "password-check-item password-check-item--passed" : "password-check-item"}>
                    {check.passed ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                    {check.label}
                  </p>
                ))}
              </div>
              <div className="password-suggestions">
                <h4>Suggestions</h4>
                <ul>{result.suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ul>
              </div>
              <p className="career-caveat">This is a local estimate, not a breach-database check or a guarantee against compromise. Use a unique password and a password manager.</p>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}