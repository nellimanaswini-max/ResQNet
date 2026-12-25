from uuid import UUID
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.config import settings
from schemas.auth import Credentials, Registration
from services import auth

router = APIRouter()
cookie_path = "/api/v1/auth"


def result(data):
    return {"success": True, "data": data, "errors": None, "message": "OK"}


def issue(response, pair):
    data, token = pair
    response.set_cookie("refresh", token, httponly=True, secure=settings.cookie_secure,
                        samesite="strict", path=cookie_path,
                        max_age=settings.refresh_token_expire_days * 86400)
    return result(data)


def cookie(request: Request):
    if (request.headers.get("origin") not in settings.cors_origins
            or request.headers.get("x-resqnet") != "web"):
        raise HTTPException(403, "Invalid request origin.")
    return request.cookies.get("refresh", "")


async def identity(credentials: HTTPAuthorizationCredentials | None = Depends(HTTPBearer(auto_error=False))):
    return await auth.current(credentials.credentials if credentials else "")


@router.post("/auth/register", status_code=201)
async def register(data: Registration):
    return result(await auth.register(data))


@router.post("/auth/login")
async def login(data: Credentials, response: Response):
    return issue(response, await auth.login(data))


@router.post("/auth/refresh")
async def refresh(response: Response, token: str = Depends(cookie)):
    return issue(response, await auth.renew(token))


@router.post("/auth/logout")
async def logout(response: Response, token: str = Depends(cookie)):
    await auth.renew(token, logout=True)
    response.delete_cookie("refresh", path=cookie_path, secure=settings.cookie_secure,
                           httponly=True, samesite="strict")
    return result(None)


@router.get("/users/me")
async def profile(user=Depends(identity)):
    return result(user)


@router.get("/workspaces/{role}")
async def workspace(role: Literal["citizen", "volunteer", "operations"], user=Depends(identity)):
    if user["role"] != role:
        raise HTTPException(403, "This workspace belongs to a different role.")
    return result(user)


@router.post("/auth/volunteer", status_code=201)
async def apply(data: Registration):
    await auth.register(data, "volunteer", applicant=True)
    return result({"status": "pending"})


async def owner(user=Depends(identity)):
    if user["role"] != "operations" or not user["owner"]:
        raise HTTPException(403, "Only the owner can review applications.")


@router.get("/admin/applications", dependencies=[Depends(owner)])
async def applications():
    return result(await auth.applications())


@router.patch("/admin/applications/{uid}/{decision}", dependencies=[Depends(owner)])
async def decide(uid: UUID, decision: Literal["approve", "decline"]):
    await auth.review(uid, decision == "approve")
    return result(None)
