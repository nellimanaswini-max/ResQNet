from fastapi import APIRouter, Response

from services import health

router = APIRouter()


@router.get("/health")
async def readiness(response: Response):
    ok = await health.ready()
    response.headers["Cache-Control"] = "no-store"
    response.status_code = 200 if ok else 503
    return {
        "success": ok,
        "data": {"database": "ready"} if ok else None,
        "message": "Ready" if ok else "Database unavailable or not initialized",
        "errors": None if ok else ["database_unavailable"],
    }
