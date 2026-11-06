# Phase 12 Route Inventory

This audit covers the requested feature routes against `frontend/app`, `frontend/components`, `frontend/hooks`, `frontend/lib`, `backend/app/api`, `backend/app/models`, dependencies, and project documentation.

| Route / feature | Frontend route and UI | Backend / persistence | Finding and Phase 12 direction |
| --- | --- | --- | --- |
| `/resume-analyzer` | No page or component; the dynamic feature route returns 404 for this slug. | No resume API or resume model. | Genuinely absent. Build a text-based resume/job-description analyzer with clear, deterministic matching criteria; do not claim external ATS validation. |
| `/resume-builder` | No page or component; the dynamic feature route returns 404. | No resume API or resume model. | Genuinely absent. Build a structured form that produces a usable, downloadable resume document without pretending to persist it. |
| `/interview-coach` | No page or component; the dynamic feature route returns 404. | `AIConversation` and `AIMessage` tables exist, but no chat API or UI uses them. AI key and base URL are not configured in this environment. | No working AI coach exists. Build a clearly identified local practice workflow with transparent rubric-based feedback; do not label it AI-generated. |
| `/career-guidance` | No page or component; the dynamic feature route returns 404. | No career API or career-specific persistence. AI configuration is absent. | Genuinely absent. Build an explainable, local role-matching workflow from user-provided interests/skills; do not claim an AI or labor-market lookup. |
| `/notifications` | No route or component. | `Alert` model exists and the dashboard API returns owner-scoped recent alerts; no dedicated alert API or read mutation exists. | Add a real notification UI and API using `Alert`; implement read state using `Alert.is_read`, not another notification table. |
| `/alerts` | Dynamic route exists but renders an inactive “Coming in the next security module” page. Dashboard `RecentAlerts` already renders real alert rows. | `Alert` model and dashboard aggregation exist. | Reuse the existing alert records and dashboard behavior; make this the canonical notifications page and retain `/notifications` as an alias. |
| `/activity-history` | No route or dedicated page. | No Activity model/API. Dashboard aggregation already reads existing scan/check tables into `recent_scans`. | Aggregate existing scan, recruiter-check, and alert records in an owner-scoped read API; do not add a second activity table. |
| `/activity` | No route or dedicated page. | Same sources as activity history. | Alias the same activity page/data as `/activity-history`. |
| `/file-storage` | No route, component, or upload flow. | No file model, upload API, Supabase/S3 configuration, or storage dependency exists. | Genuinely absent. Implement a bounded, private database-backed file store with owner-scoped list/download/delete and an Alembic migration; avoid introducing a second storage provider. |
| `/security-center` | No route or dedicated page. | The authenticated dashboard API already provides protection status, risk distribution, recent scans, and recent alerts. | Compose a protected security-center view from existing dashboard data and link to working check workflows; do not create duplicate scan records or security tables. |
| `/profile` | Dynamic route exists but is an inactive placeholder. | `User` stores name/email; `GET /api/auth/me` works, but no update endpoint exists. | Add an authenticated name update using the existing User row and expose it through the frontend BFF. |
| `/settings` | Dynamic route exists but is an inactive placeholder. | No settings model, API, or implemented preference exists. | Keep the route authenticated and explicitly mark it Coming Soon rather than inventing nonfunctional preferences. |

## Cross-Cutting Findings

- `frontend/hooks` is empty; no hidden feature hooks were found.
- The sidebar currently links to several planned pages that visibly say inactive only after navigation. Keep those links, but label them “Coming Soon” in navigation.
- Existing recruiter analysis, history, API ownership, alert creation/deduplication, pre-hydration safeguards, and mobile behavior are working and must remain unchanged.
- No migration is needed for profile, alerts, activity aggregation, security center, or the local career tools. File content persistence requires a new owner-scoped file table and migration.
- Existing documentation is only a starter README and does not specify behavior for these routes.

## Phase 12 Implementation Update

- `/resume-analyzer`: active local resume/job-description term comparison; no ATS claims or server persistence.
- `/resume-builder`: active structured preview and browser print/Save as PDF; the draft remains in the browser session.
- `/interview-coach`: active question practice with a transparent local response checklist; not represented as AI.
- `/career-guidance`: active skill/interest matching against a disclosed local role catalog.
- `/notifications` and `/alerts`: both render the same owner-scoped Alert feed; read/unread state uses `Alert.is_read`.
- `/activity` and `/activity-history`: both render the same owner-scoped aggregation of existing checks and alerts.
- `/file-storage`: active private upload/list/download/delete with a 5 MB cap and supported-type allowlist. Content is stored in the database and served as an attachment; the migration `4c1631af98c2` is applied to the development database.
- `/security-center`: active view composed from the existing authenticated dashboard summary.
- `/profile`: active authenticated name update through `/api/auth/me`; email remains read-only.
- `/settings`: protected and explicitly marked Coming Soon because no settings model or preferences exist.
- Existing unimplemented Threat Radar, Password Analyzer, Privacy Checker, AI Security Coach, and Reports links remain present and carry a visible Coming Soon label.