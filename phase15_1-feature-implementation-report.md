# Phase 15.1 Feature Implementation Report

## Overall status

**Status: PARTIAL - do not mark Phase 15.1 complete yet.** The four previously missing modules are implemented, and the two AI text features now call a real OpenAI-compatible provider from the backend. The local environment has no `AI_API_KEY` or `AI_API_BASE_URL`, so live provider-generated Interview Coach and Career Roadmap outputs could not be verified end to end. Both return an explicit 503 rather than fabricated output. Their provider request/response behavior is covered with mocked-transport tests.

No deployment was started. No existing application feature was removed. The local test account and synthetic upload fixtures were deleted after browser testing.

## Features implemented

### Password Security Checker

- Replaced the Coming Soon route with an authenticated, responsive checker.
- Checks length, character classes, common passwords, repeated characters, and predictable sequences; provides a weak/fair/strong estimate and specific suggestions.
- Analysis runs entirely in the browser. The submitted value is not sent to an API, saved, or logged. Clear removes the value and result.
- The heuristic is not a breach-database check or a guarantee of security.

### Resume Privacy Checker

- Added authenticated PDF/DOCX upload and in-memory extraction using `pypdf` and `python-docx`.
- Detects email, phone, street address, SSN-like/Aadhaar-like identifiers, and labeled dates of birth; returns short excerpts and offsets for highlighting.
- Enforces 5 MiB upload, PDF page, DOCX expansion, and extracted-text limits; rejects invalid, encrypted, image-only, and unsupported documents.
- No resume content or findings are persisted. The selected file reference is cleared after a successful scan; only short excerpts remain in current page state until cleared or navigation.
- Pattern detection can miss sensitive data or flag benign text. Scanned/image-only PDFs are unsupported.

### QR Security Analyzer

- Added authenticated PNG/JPEG QR decoding using `zxing-cpp` and Pillow.
- Decoded HTTP(S) URLs pass through the existing structural phishing analyzer. Sensitive query values are redacted from both URL analysis and displayed decoded content. Non-HTTP schemes receive an explicit warning.
- No destination is opened, fetched, or rendered as a link. Images and decoded content are not persisted.
- Enforces 5 MiB, 4096-pixel-per-side, and 16-megapixel limits; rejects unsupported, malformed, or undecodable images.

### AI Image Detector

- Added authenticated PNG/JPEG/WebP analysis with backend format/signature decoding, 5 MiB and dimension limits, and no persistence.
- Uses the genuine Hugging Face ViT image classifier `dima806/ai_vs_real_image_detection`, pinned to revision `5d647683672ffd0080441f4e8b4345934c44cc61`, Apache-2.0. Inference uses CPU-only PyTorch and Transformers. The model weights are cached outside the repository.
- Returns `REAL` and `FAKE` softmax scores, selected label, model revision, and explicit caveats. Scores are not calibrated probabilities and predictions are estimates, not proof.
- The model card reports CIFAKE validation and warns of concept drift from newer generators. General accuracy, deepfake detection, and current-generator performance are not established by this task’s smoke test.
- First use requires internet access to download the model unless it is already cached; unavailable model/runtime returns 503.

### AI Interview Coach

- Replaced the local checklist with authenticated backend calls for role-specific question generation and answer feedback (strengths, improvements, and a sample outline).
- Uses existing backend-only `AI_API_KEY`, `AI_API_BASE_URL`, and `AI_MODEL` settings through a shared OpenAI-compatible JSON provider service. API keys do not enter frontend bundles.
- Role and answer text are sent to the configured provider for each request and are not saved by the app. The UI discloses this and warns against submitting sensitive personal information.
- AI output is constrained and validated; provider errors return a clear service error, with no synthetic fallback.
- Live generation was not possible because this environment has no configured AI provider key/base URL.

### Career Roadmap

- Replaced local keyword matching with an authenticated AI-generated role roadmap based on selected role, optional current skills, and weekly time budget.
- Structured output includes skills to build, sequential learning stages, objectives, projects, and milestones.
- Roadmaps are saved to the authenticated user’s account and support list, detail, and delete operations with owner checks.
- Optional skill context is sent to the configured AI provider but is not persisted; only the target role and generated roadmap are saved.
- Live generation was not possible because this environment has no configured AI provider key/base URL.

## APIs added

- `POST /api/privacy-checks/analyze` - authenticated raw PDF/DOCX scan; memory-only.
- `POST /api/qr/analyze` - authenticated raw PNG/JPEG QR decode and URL inspection; memory-only.
- `POST /api/image-detection/analyze` - authenticated image inference; memory-only.
- `POST /api/ai/interview-coach` - authenticated provider-backed `question` or `feedback` action.
- `GET /api/career-roadmaps` - list the current user’s saved roadmaps.
- `POST /api/career-roadmaps` - generate and save an AI roadmap for the current user.
- `GET /api/career-roadmaps/{roadmap_id}` - retrieve an owner-scoped roadmap.
- `DELETE /api/career-roadmaps/{roadmap_id}` - delete an owner-scoped roadmap.
- Same-origin Next.js proxy routes were added for each client API call; bearer tokens and provider keys remain server-side.

## Database changes

- Added `career_roadmaps` with `id`, `user_id` (cascade foreign key and index), `target_role`, JSON/JSONB `content`, and `created_at`.
- Added Alembic migration `c6a9f3d71b42_add_career_roadmaps.py`; it is the sole migration head. Apply it in target environments through the normal Alembic upgrade step.
- Password checks, resume scans, QR scans, image predictions, interview answers, and career skills context are not persisted.

## AI model and provider integrations

- Image classifier: `dima806/ai_vs_real_image_detection`, Apache-2.0, immutable revision `5d647683672ffd0080441f4e8b4345934c44cc61`, 85.8M parameters, `REAL`/`FAKE` classes. This model is specialized to its training distribution and subject to concept drift.
- Interview and roadmap generation: existing OpenAI-compatible settings are now used server-side, with a JSON response contract and validation. No API credentials were found in this environment; the implementation reports unavailable rather than generating canned content.
- No external provider/model keys are included in frontend code or repository files.

## Files changed

- Backend configuration/dependencies: [backend/.env.example](backend/.env.example), [backend/app/core/config.py](backend/app/core/config.py), [backend/requirements.txt](backend/requirements.txt).
- Backend registration/data model: [backend/app/main.py](backend/app/main.py), [backend/app/models/entities.py](backend/app/models/entities.py), [backend/app/models/__init__.py](backend/app/models/__init__.py), [backend/alembic/versions/c6a9f3d71b42_add_career_roadmaps.py](backend/alembic/versions/c6a9f3d71b42_add_career_roadmaps.py).
- Backend APIs: `backend/app/api/ai_interview.py`, `career_roadmaps.py`, `image_detection.py`, `privacy.py`, `qr.py`.
- Backend schemas: `backend/app/schemas/ai_interview.py`, `career_roadmaps.py`, `image_detection.py`, `privacy.py`, `qr.py`.
- Backend services: `backend/app/services/ai_provider.py`, `ai_interview.py`, `career_roadmaps.py`, `image_detector.py`, `privacy_analyzer.py`, `qr_analyzer.py`.
- Frontend routing/proxies: new pages for `/password-analyzer`, `/privacy-checker`, `/qr-analyzer`, and `/ai-image-detection`; proxies under `frontend/app/api/ai`, `career-roadmaps`, `image-detection`, `privacy-checks`, and `qr`.
- Frontend components: new components under `frontend/components/phase15/`; updated `frontend/components/dashboard/dashboard-sidebar.tsx`, `frontend/app/[feature]/page.tsx`, `frontend/app/interview-coach/page.tsx`, `frontend/app/career-guidance/page.tsx`, and `frontend/components/phase12/career-tools.tsx`.
- UI styling: `frontend/app/globals.css`.
- Tests: new `backend/tests/test_ai_interview.py`, `test_career_roadmaps.py`, `test_image_detector.py`, `test_privacy_analyzer.py`, and `test_qr_analyzer.py`; scanner ownership tests extended in `backend/tests/test_phase12_routes.py`.

## Tests performed and actual results

- Full backend suite: `python -m pytest -q` from `backend/` - **94 passed, 1 existing Starlette TestClient deprecation warning**.
- Focused tests: Resume Privacy **4 passed**; QR Analyzer **5 passed**; AI Image Detector **3 passed**; Interview Coach **4 passed**; Career Roadmap **1 passed**.
- PostgreSQL migration: Alembic upgraded `8e2f5a61c3b4 -> c6a9f3d71b42` successfully.
- Frontend TypeScript: `npx tsc --noEmit` - passed.
- Frontend lint: `npm run lint` - passed with no warnings.
- Production build: `npm run build` - passed; 29 static pages generated and all new dynamic routes compiled.
- Password browser test: empty/whitespace blocked; common password flagged; long mixed sample produced a strong estimate; Clear reset the UI; no API call occurred; 128-character limit verified; 390px/1440px no overflow.
- Resume browser test: invalid `.md` returned 422; synthetic DOCX produced email, phone, address, and DOB findings with four highlights; file input cleared after scan; Clear removed excerpts. Backend tests cover valid PDF and DOCX, malformed/empty/oversized input, authentication, and non-persistence.
- QR browser test: invalid `.md` returned 422; actual PNG QR decoded; phishing indicators shown; sensitive token redacted; URL rendered as inert text with warnings; JPEG decoding is covered by backend tests; 390px/1440px no overflow.
- AI image browser test: unsupported `.md` returned 422; actual pinned model returned both scores and disclaimer; 390px/1440px no overflow. A separate synthetic-image CPU smoke returned scores; neither prediction was treated as a correctness test.
- Interview Coach browser test: empty role blocked; with no configured key, request returned 503 and no generated question. Mocked provider tests cover question generation, answer feedback, validation, and provider JSON handling.
- Career Roadmap browser test: selected role and current skills were submitted; with no configured key, request returned 503, no fake roadmap appeared, and no roadmap was saved. Mocked provider test covers structured generation, stage validation, persistence, list/detail/delete, and cross-user denial.
- Screenshots were captured in the VS Code browser for the mobile Resume Privacy Checker and QR Analyzer; they are not checked into the repository.

## Dependency audit and remaining limitations

- Frontend `npm audit --audit-level=moderate`: **2 residual findings**: 1 critical `cross-spawn` and 1 high `minimatch`. No breaking forced upgrade was applied during Phase 15.1.
- Backend `pip_audit -r requirements.txt`: no normal known package finding was reported in the final run. `torch==2.9.1+cpu` was explicitly skipped because this CPU build is not resolvable as a normal PyPI advisory package.
- A skipped Torch audit entry is a coverage limitation, not evidence that Torch is vulnerability-free.
- No AI provider credentials are configured. Live interview question/answer and live roadmap generation therefore remain unverified; set `AI_API_KEY` (and, if needed, `AI_API_BASE_URL`/`AI_MODEL`) in the backend environment, never in frontend variables, before claiming those two provider workflows complete.
- The image model has documented dataset and generator limitations; the single smoke test proves inference works, not detection accuracy. Use independent provenance checks for consequential decisions.
- Resume and image checks are pattern/model-based and can miss information or misclassify. QR URL checks are structural and do not resolve destination ownership or fetch threat intelligence.

## Final status

**Partial.** Password checking, resume privacy scanning, QR decoding/analysis, and real model inference are implemented and tested. Interview Coach and Career Roadmap use genuine backend provider calls and have mocked integration coverage, but live end-to-end generation is blocked by the absent provider key. Full backend verification passed with 94 tests; frontend TypeScript, lint, and production build passed. Residual frontend dependency findings and provider/key limitations remain documented. No feature uses fake successful output, and no deployment was started.
