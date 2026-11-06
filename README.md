# CyberShield AI

CyberShield AI is a cybersecurity-aware platform for students to assess suspicious job offers, scam patterns, phishing behavior, and sensitive information requests in a cautious, evidence-based workflow.

## Project structure

- frontend/ - Next.js + TypeScript foundation
- backend/ - FastAPI + SQLAlchemy + Alembic foundation

## Local development

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Environment

Copy the example env files before running the project:

- .env.example
- frontend/.env.example
- backend/.env.example

## Phase 1 scope

This repository currently includes the technical foundation only:
- app structure
- environment configuration
- frontend health route
- backend health endpoint
- database and Alembic foundation
- CORS configuration
