# Phase 15 Functional Testing Report

## Scope and result

Phase 15 tested the existing application against the 15 requested modules without rebuilding the project or changing application behavior. The inventory showed that several requested AI/security tools are intentionally inactive or are implemented only as local rule-based helpers. Those features are recorded as partial or not implemented, not as passing functionality.

**Overall status: PARTIAL - do not treat Phase 15 as complete.** Core implemented workflows passed the executed tests, but QR analysis, AI-image detection, password analysis, and resume privacy checking are not active features. The interview coach and career guidance tools also do not provide the requested AI interview or career roadmap behavior.

## Module results

| # | Module | Test cases | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| 1 | User registration and login | Register a new account; log in; try duplicate email, wrong password, and empty registration. | Valid details create an account and establish a session; invalid/duplicate inputs receive a useful error; empty required fields are blocked. | Registration returned 201 and redirected with a confirmation; login returned 200 and opened the protected workspace; duplicate registration displayed an existing-account message; invalid login displayed a generic credential error; blank registration was blocked by browser validation. | PASS |
| 2 | Logout and session management | Sign out, visit a protected page, then call protected APIs without a session. | Session is cleared; protected page redirects to login; protected APIs deny access. | Sign out redirected to login; `/dashboard` redirected to login with `next`; six APIs (preferences, drafts, files, job offers, fraud, phishing) each returned 401 without auth. | PASS |
| 3 | Dashboard and navigation | Load the dashboard; navigate using the mobile navigation control. | Authenticated dashboard data renders and navigation opens the selected active route. | Command Center rendered with live account metrics and activity; mobile navigation opened and routed to Job Offer Scanner. Dashboard and relevant backend API responses were successful. | PASS |
| 4 | Settings and account preferences | Change the landing page and toggles, save, reload, and inspect persisted values. | Save reports success and values survive a reload for the same account. | `security_center`, compact mode, and hidden dashboard alerts were saved and reloaded unchanged. A plain login used the saved Security Center landing; explicit `next=/dashboard` remained authoritative. | PASS |
| 5 | Resume upload and draft history | Upload a PDF; build a resume preview; save a draft; open history. | Supported resume file is stored; draft is persisted and visible in account history. | A valid PDF was accepted and listed; a resume preview was built, saved with a success message, and appeared in server-backed draft history. The upload is generic file storage; there is no resume extraction/parser workflow. Test PDF was deleted after validation. | PASS for upload and saved-draft behavior |
| 6 | Fake job offer detection | Submit empty input and a registration-fee/OTP offer; inspect result and saved history. | Empty content is blocked; suspicious indicators and next steps are explained; result is saved. | Empty submission stayed in the ready state. The sample was scored high risk, showed fee and credential warnings, and appeared in saved scan history. Existing analyzer tests include benign and suspicious examples; this is not a broad detection-accuracy benchmark or proof that any offer is fraudulent. | PASS for tested cases |
| 7 | Fake email and SMS detection | Paste email-style and SMS/WhatsApp-style recruitment messages into Fraud Detector. | Text containing suspicious fee, credential, or exclusive-channel patterns is surfaced cautiously. | The email-style sample surfaced payment, guarantee, urgency, and OTP indicators; the SMS-style sample surfaced payment and informal-channel indicators. The available feature analyzes pasted text; it does not connect to mailboxes or SMS providers. | PASS for pasted-text analysis; no native email/SMS integration |
| 8 | QR code security analysis | Inspect active routes, UI, and API inventory for a QR scanner or analyzer. | A QR code can be decoded and its destination analyzed without opening it. | No active QR UI, route, or API was found. QR decoding and malicious-destination analysis could not be exercised. | NOT IMPLEMENTED |
| 9 | AI image detection (real vs AI) | Inspect active routes, UI, and API inventory for image authenticity analysis. | An image can be evaluated with uncertainty communicated; no 100% accuracy claim. | No active image-detection UI, model, route, or API was found. Accuracy and incorrect-prediction behavior cannot be assessed. | NOT IMPLEMENTED |
| 10 | AI interview coach | Submit an empty answer; review a substantive answer; advance to the next question. | Coach provides an interview-specific AI response and handles empty input/loading/errors. | Empty review was disabled; a substantive answer produced four structure checklist items; Next question advanced and reset the answer. The page explicitly says the checklist is local and is not an AI interview or hiring evaluation. No AI response service exists in this workflow. | PARTIAL - local checklist only |
| 11 | Career roadmap | Submit matching, non-matching, and empty skills. | A career roadmap is produced for relevant inputs, with validation for empty input. | Security skills matched the Security Analyst role; unrelated terms produced a no-match state; empty skills were browser-validated. This is a small local keyword-to-role matcher, not a roadmap or AI/labor-market recommendation. | PARTIAL - role matching only |
| 12 | Password security checker | Open the Password Analyzer route and inspect controls and service integration. | A password can be assessed privately with useful feedback. | The route presents an inactive/Coming Soon state and no checker form or API. | NOT IMPLEMENTED |
| 13 | Resume privacy checker | Open the Privacy Checker route and inspect controls and API integration. | Resume content can be assessed for sensitive data and handling risks. | The route presents an inactive/Coming Soon state and no checker form or API. A database model exists, but there is no active user-facing workflow. | NOT IMPLEMENTED |
| 14 | File upload and download | Upload unsupported and supported files; retrieve a stored file; verify cleanup and ownership behavior. | Unsupported types are rejected; valid content persists; download returns the original bytes with safe headers; access is owner-scoped. | Unsupported Markdown was rejected with 415; valid TXT and PDF uploads were stored; authenticated same-origin download returned 200, the expected 304 bytes, attachment disposition, and `nosniff`. Test uploads were removed. Backend tests cover ownership, spoofed signatures, oversize uploads, and deletion. | PASS |
| 15 | Responsive mobile and desktop UI | Check seven active routes at 390px and 1440px; open mobile navigation; capture dashboard views. | Content remains usable without horizontal overflow and navigation works at both widths. | Dashboard, settings, resume builder, job scanner, fraud detector, phishing scanner, and file storage had no horizontal overflow at either width. Mobile navigation worked. Dashboard screenshots were captured at 390x844 and 1440x1000. | PASS for checked routes and widths |

## Automated and browser evidence

### Backend

- Full suite: `python -m pytest -q` from `backend/` - **77 passed, 1 warning**.
- The 3 Phase 15 regression tests added to [backend/tests/test_phase12_routes.py](backend/tests/test_phase12_routes.py) cover job-offer, fraud, and phishing scan authentication, validation, persistence, and cross-account ownership. Fraud checks OTP redaction; phishing checks sensitive-query redaction.
- Focused scanner test run: **3 passed**.
- The single warning is an existing Starlette TestClient deprecation warning for `anyio.abc.BlockingPortal`.

### Frontend

- `npx tsc --noEmit` - passed.
- `npm run lint` - passed.
- `npm run build` - passed on Next.js 16.4.5; 24 static pages generated and dynamic routes compiled.
- `npm audit --audit-level=moderate` - `found 0 vulnerabilities`.

### Browser and API logs

- Valid registration/login: 201/200; duplicate registration: 409; invalid login: 401.
- Job-offer analysis: 201; Fraud Detector email/SMS-style samples: 201 each.
- Phishing invalid URL: 422; valid structural analysis: 201; sensitive query value displayed redacted.
- Unsupported upload: 415; valid TXT/PDF upload: 201; authenticated download: 200.
- Screenshots were captured in the VS Code browser session at desktop and mobile dimensions; they are not stored as repository files.

### Dependency audit context

- `pip_audit -r requirements.txt` still reports **15 known findings in 3 packages** (`starlette`, `python-jose`, and `ecdsa`). These findings remain visible and are documented in [phase14_5-dependency-remediation-report.md](phase14_5-dependency-remediation-report.md); they were not suppressed or changed by Phase 15.

## Bugs and fixes

- Reproducible application bugs found: **0**.
- Application behavior fixes made: **0**. No feature or runtime code was changed.
- Test coverage added: 3 backend scanner API regression tests.
- One dashboard tab remained on the loading fallback during development-browser navigation even though the backend calls returned 200. A fresh navigation rendered the dashboard; this was not reproduced as a consistent application failure, so no change was made.
- Some initial automation attempts used ambiguous locators, incorrect working directories, or browser APIs unavailable in the integrated browser. Those were corrected as test-harness issues and are not counted as product failures.

## Remaining issues

1. QR analysis, AI-image detection, Password Analyzer, and Privacy Checker are not implemented as active features.
2. Interview Coach is a local structure rubric, not an AI interview coach; Career Guidance is keyword matching, not a career roadmap.
3. Job-offer and fraud analysis are rule-based indicators. The representative tests do not establish precision/recall, and no detection result should be treated as certainty.
4. Generic file storage accepts supported documents but does not parse or privacy-scan uploaded resumes.
5. The backend dependency audit continues to report 15 findings across three packages.
6. Responsive checks cover seven active routes at 390px and 1440px; they are not exhaustive device/browser/accessibility testing.

## Totals and status

Counting convention: 77 individual backend test cases plus 15 module-level browser/capability test batches (one for each requested module). Frontend typecheck, lint, build, and dependency audits are reported separately as verification gates, not added to the functional-case total. A capability check for an absent feature is recorded as not implemented and is never counted as passed.

- Total functional checks performed: **92**
- Passed: **86** (77 backend tests + 9 complete module batches)
- Failed: **0 reproducible implemented-feature failures**
- Partial: **2** (AI interview coach behavior; career roadmap behavior)
- Not implemented: **4** (QR analysis, AI image detection, password checker, resume privacy checker)
- Application bugs fixed: **0**
- Regression tests added: **3**

**Phase 15 status: PARTIAL / NOT COMPLETE.** The implemented functional flows tested here passed, but the four unavailable modules and two capability mismatches prevent a complete pass for the requested 15-module scope. No Phase 16 work is implied by this report.
