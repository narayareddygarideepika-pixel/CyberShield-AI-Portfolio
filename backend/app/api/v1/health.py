from fastapi import APIRouter
from sqlalchemy import text

from app.db.session import SessionLocal

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict:
    db_connected = False
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db_connected = True
    except Exception:
        db_connected = False
    finally:
        try:
            db.close()
        except Exception:
            pass

    return {
        "ok": True,
        "message": "API health check OK",
        "database": {
            "connected": db_connected,
        },
    }
