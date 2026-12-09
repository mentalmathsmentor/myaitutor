from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..db.session import get_db
from ..services import storage

# Keystroke/typing-pattern tracking was removed in Dec 2026; only the visit counter remains here.
router = APIRouter(tags=["analytics"])


@router.post("/visit")
async def record_visit(db: AsyncSession = Depends(get_db)):
    """Increment visit counter and return the new count."""
    try:
        count = await storage.increment_visit_count(db)
        return {"count": count}
    except Exception:
        return {"count": 0}


@router.get("/visits")
async def get_visits(db: AsyncSession = Depends(get_db)):
    try:
        count = await storage.get_visit_count(db)
    except Exception:
        return {"count": 0}
    return {"count": count}
