from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.dashboard import router as dashboard_router
from app.api.alerts import router as alerts_router
from app.api.activity import router as activity_router
from app.api.files import router as files_router
from app.api.preferences import router as preferences_router
from app.api.resume_drafts import router as resume_drafts_router
from app.api.fraud import router as fraud_router
from app.api.job_offers import router as job_offers_router
from app.api.phishing import router as phishing_router
from app.api.recruiters import router as recruiters_router
from app.api.privacy import router as privacy_router
from app.api.qr import router as qr_router
from app.api.image_detection import router as image_detection_router
from app.api.ai_interview import router as ai_interview_router
from app.api.career_roadmaps import router as career_roadmaps_router
from app.api.v1.auth import router as auth_router
from app.api.v1.health import router as health_router
from app.core.config import settings
from app.core.security import setup_cors
from app.db.session import SessionLocal

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="CyberShield AI backend foundation",
)

setup_cors(app)
app.include_router(health_router, prefix="/api/v1")
app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(alerts_router)
app.include_router(activity_router)
app.include_router(files_router)
app.include_router(preferences_router)
app.include_router(resume_drafts_router)
app.include_router(fraud_router)
app.include_router(job_offers_router)
app.include_router(phishing_router)
app.include_router(recruiters_router)
app.include_router(privacy_router)
app.include_router(qr_router)
app.include_router(image_detection_router)
app.include_router(ai_interview_router)
app.include_router(career_roadmaps_router)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [
        {"loc": error.get("loc"), "msg": error.get("msg"), "type": error.get("type")}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.get("/")
async def root() -> dict:
    return {
        "app": settings.app_name,
        "status": "ok",
        "environment": settings.app_env,
    }


@app.get("/health")
async def health() -> JSONResponse:
    db_ok = False
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    finally:
        try:
            db.close()
        except Exception:
            pass

    return JSONResponse(
        status_code=200,
        content={
            "ok": True,
            "message": "Backend is healthy",
            "app": settings.app_name,
            "environment": settings.app_env,
            "database": {
                "connected": db_ok,
                "database_url_configured": bool(settings.database_url),
            },
        },
    )
