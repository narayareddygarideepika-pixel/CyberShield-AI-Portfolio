from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.db.session import SessionLocal

router = APIRouter(tags=["health"])


def check_database_connection() -> bool:
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


@router.get("/health")
async def health() -> JSONResponse:
    db_connected = check_database_connection()
    return JSONResponse(
        status_code=200 if db_connected else 503,
        content={
            "ok": db_connected,
            "message": "API health check OK" if db_connected else "Database health check failed",
            "database": {
                "connected": db_connected,
            },
        },
    )
