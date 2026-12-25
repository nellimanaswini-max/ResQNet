import asyncio
from contextlib import asynccontextmanager
from services.analysis import worker
from services.live import listen

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from core.config import settings
from core.database import engine
from routers import auth, health, incidents, dispatch, volunteers, shelters, resources, analysis, analytics, notifications


@asynccontextmanager
async def lifespan(app: FastAPI):
    tasks = [asyncio.create_task(worker()), asyncio.create_task(listen())]
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await engine.dispose()


app = FastAPI(title="ResQNet", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins,
                   allow_credentials=True, allow_methods=["GET", "POST", "PATCH"],
                   allow_headers=["Authorization", "Content-Type", "X-ResQNet", "Idempotency-Key"])
for router in (auth.router, health.router, incidents.router, dispatch.router, volunteers.router, shelters.router, resources.router, analysis.router, analytics.router, notifications.router):
    app.include_router(router, prefix="/api/v1")


@app.middleware("http")
async def private_data(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(HTTPException)
async def http_error(request, exc):
    return JSONResponse({"success": False, "data": None, "message": exc.detail,
                         "errors": [str(exc.status_code)]}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    fields = [str(error["loc"][-1]) for error in exc.errors()]
    return JSONResponse({"success": False, "data": None, "message": "Check your input.",
                         "errors": fields}, status_code=422)
