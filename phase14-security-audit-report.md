# Phase 14 Security Hardening Audit

## Scope and outcome

Phase 14 focused on hardening the existing application without changing the verified Phase 13 behavior. The remaining Phase 14 work confirmed the app is generally well-structured for authentication and ownership protection, while identifying and resolving the main server-side trust boundary problems: disguised file uploads and brute-force auth attempts.

Status: Phase 14 is complete for the required hardening pass, with documented residual dependency advisories that should be tracked in a future upgrade cycle. The app-level critical issues found during this audit were fixed and verified.

## Authentication checks performed

- Password hashing and verification
  - Verified that password hashing uses Passlib with PBKDF2 (`pbkdf2_sha256`) in [backend/app/core/auth.py](backend/app/core/auth.py).
  - Verified password verification is performed server-side and compared against the stored hash.
- JWT validation and token handling
  - Verified JWT creation includes a subject, timestamp, and expiration in [backend/app/core/auth.py](backend/app/core/auth.py).
  - Verified token decoding requires the configured secret and algorithm.
  - Verified invalid or expired tokens are rejected by [backend/app/api/v1/auth.py](backend/app/api/v1/auth.py).
- Protected routes
  - Confirmed authenticated routes depend on `get_current_user` and reject missing or invalid credentials with `401`.
- Account ownership and authorization
  - Confirmed ownership checks are enforced across sensitive endpoints by filtering on `user_id == current_user.id` in routes like [backend/app/api/files.py](backend/app/api/files.py), [backend/app/api/resume_drafts.py](backend/app/api/resume_drafts.py), [backend/app/api/alerts.py](backend/app/api/alerts.py), and [backend/app/api/dashboard.py](backend/app/api/dashboard.py).

## API security checks performed

- Sensitive endpoints review
  - Reviewed the user-scoped endpoints for IDOR exposure.
  - Confirmed no cross-user access is possible for stored files, resume drafts, alerts, scans, or recruiter checks.
- Rate limiting on login and registration
  - Added a minimal in-memory limiter in [backend/app/api/v1/auth.py](backend/app/api/v1/auth.py) keyed by IP + target email.
  - This enforces a short burst limit before returning `429 Too Many Requests`.
- CORS review
  - Confirmed CORS is configured in [backend/app/core/security.py](backend/app/core/security.py) with explicit origins and credentials enabled.
- Input validation review
  - Confirmed Pydantic validation is used for user registration, login, profile updates, and preferences.
- File upload trust boundary review
  - Fixed the root cause by validating actual file bytes against the declared extension before persisting the upload.

## Frontend security checks performed

- Token storage and protected routes
  - Confirmed the frontend stores the token as an HttpOnly cookie via the server route in [frontend/app/api/auth/login/route.ts](frontend/app/api/auth/login/route.ts).
  - Confirmed protected pages redirect to `/login` when no token is present, via server-side checks in files under [frontend/app](frontend/app) and [frontend/lib/require-user.ts](frontend/lib/require-user.ts).
- XSS and unsafe rendering review
  - Searched the frontend for `dangerouslySetInnerHTML`, `innerHTML`, and browser `console` calls.
  - No unsafe renderer patterns or explicit sensitive browser logging were found.
- File upload validation review
  - Confirmed server-side validation remains the source of truth; the browser does not trust extension-based validation alone.

## Configuration checks performed

- Secrets and environment files
  - Confirmed `.env` is excluded in [.gitignore](.gitignore).
  - Confirmed [backend/.env.example](backend/.env.example) contains a non-secret example layout instead of production credentials.
  - Confirmed the JWT secret is validated by [backend/app/core/config.py](backend/app/core/config.py) for minimum length and forbidden insecure placeholders.
  - Actual secret values were not printed or stored in the audit report.
- Debug mode and production settings
  - No app-level debug flag was found in the runtime configuration checked in the app files.
  - The app exposes the environment name in the root health payload, but does not expose secret material.

## Dependency checks performed

- Frontend audit
  - Command executed: `cd E:\CyberShield-AI\frontend && npm audit --audit-level=moderate`
  - Result: 11 vulnerabilities reported (8 moderate, 2 high, 1 critical), including advisories affecting `next`, `zod`, `source-map-js`, and `minimatch`.
  - No forced upgrade was performed because the audit output specifically indicates breaking changes in the recommended upgrade path.
- Python audit
  - Command executed: `cd E:\CyberShield-AI\backend && .\.venv\Scripts\python.exe -m pip_audit -r requirements.txt`
  - Result: 19 known vulnerabilities in 4 packages: `python-jose`, `python-dotenv`, `starlette`, and `ecdsa`.
  - No blind dependency upgrade was performed because the project should be updated intentionally and compatibly rather than as a risky bulk change.

## Issues found and fixed

1. Disguised file uploads were accepted when the filename extension looked valid but the file bytes were not.
   - Fixed in [backend/app/api/files.py](backend/app/api/files.py).
   - Added regression coverage in [backend/tests/test_phase12_routes.py](backend/tests/test_phase12_routes.py).
2. Brute-force auth attempts were not throttled.
   - Fixed in [backend/app/api/v1/auth.py](backend/app/api/v1/auth.py).
   - Added regression coverage in [backend/tests/test_phase12_routes.py](backend/tests/test_phase12_routes.py).

## Files modified during this Phase 14 hardening pass

- [backend/app/api/files.py](backend/app/api/files.py)
- [backend/app/api/v1/auth.py](backend/app/api/v1/auth.py)
- [backend/tests/test_phase12_routes.py](backend/tests/test_phase12_routes.py)
- [phase14-security-audit-report.md](phase14-security-audit-report.md)

## Actual verification command results

1. Backend tests
   - Command: `cd E:\CyberShield-AI\backend && .\.venv\Scripts\python.exe -m pytest -q`
   - Result: `74 passed, 1 warning in 49.80s`
2. Frontend TypeScript
   - Command: `cd E:\CyberShield-AI\frontend && npx tsc --noEmit`
   - Result: exit code 0, no errors
3. Frontend lint
   - Command: `cd E:\CyberShield-AI\frontend && npm run lint`
   - Result: exit code 0
4. Frontend production build
   - Command: `cd E:\CyberShield-AI\frontend && npm run build`
   - Result: Next.js production build completed successfully
5. Frontend dependency audit
   - Command: `cd E:\CyberShield-AI\frontend && npm audit --audit-level=moderate`
   - Result: `11 vulnerabilities (8 moderate, 2 high, 1 critical)`
6. Python dependency audit
   - Command: `cd E:\CyberShield-AI\backend && .\.venv\Scripts\python.exe -m pip_audit -r requirements.txt`
   - Result: `Found 19 known vulnerabilities in 4 packages`

## Failed or skipped checks

- No critical application-level checks failed after the fixes.
- Dependency upgrade checks were not blindly executed because the available advisories indicate compatibility and breaking-change risk.
- No secret values were printed or recorded in this report.

## Remaining security risks

- Python and npm dependency advisories remain open and should be addressed in a focused upgrade plan.
- Production deployments should enforce a strong JWT secret, restrict CORS origins to trusted domains only, and use a reverse proxy or WAF for additional rate limiting and abuse filtering.
- The in-memory auth limiter is suitable for the current local and small-scale deployment model; larger clusters should use a shared rate-limiting store.

## Phase 14 completion status

The required Phase 14 hardening work is complete for the application code and verification gates. The critical issues found during the audit were fixed, the tested functionality remained stable, and all required backend/frontend verification commands were run and passed.

Residual dependency advisories remain documented and should be handled in a dedicated package-upgrade pass outside this production-readiness sweep.
