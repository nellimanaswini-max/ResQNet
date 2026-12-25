from datetime import datetime, timezone, timedelta

from fastapi import HTTPException
from passlib.hash import bcrypt
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool

from core import security
from core.config import settings
from core.database import engine
from models.identity import users, sessions


def public(user):
    return {"owner": user["owner"] is True,
            **{key: user[key] for key in ("id", "email", "display_name", "role")}}


async def register(data, role="citizen", *, applicant=False, owner=False):
    hashed = await run_in_threadpool(bcrypt.hash, data.password)
    try:
        async with engine.begin() as db:
            row = (await db.execute(users.insert().values(
                display_name=data.display_name, email=data.email.lower(),
                password_hash=hashed, role=role, owner=True if owner else None,
                active=not applicant, application="pending" if applicant else None
            ).returning(users))).mappings().one()
            return public(row)
    except IntegrityError:
        raise HTTPException(409, "Account could not be created with that email.") from None


def issued(user, sid, token):
    return ({"access_token": security.access_token(user["id"], sid),
             "expires_in": settings.access_token_expire_minutes * 60,
             "user": public(user)}, token)


async def login(data):
    async with engine.connect() as db:
        user = (await db.execute(select(users).where(
            users.c.email == data.email.lower(), (users.c.active | users.c.application.is_not(None)),
            users.c.deleted_at.is_(None)))).mappings().first()
    if not user or not await run_in_threadpool(bcrypt.verify, data.password, user["password_hash"]):
        raise HTTPException(401, "Email or password is incorrect.")
    if not user["active"]:
        message = ("Your volunteer application is awaiting admin approval."
                   if user["application"] == "pending" else "Your volunteer application was declined.")
        raise HTTPException(403, message)
    token, hashed = security.refresh_pair()
    async with engine.begin() as db:
        sid = await db.scalar(sessions.insert().values(
            user_id=user["id"], refresh_digest=hashed,
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
        ).returning(sessions.c.id))
        return issued(user, sid, token)


def active():
    return select(users, sessions.c.id.label("sid")).join(sessions).where(
        users.c.active, users.c.deleted_at.is_(None),
        sessions.c.revoked_at.is_(None), sessions.c.expires_at > func.now())


async def renew(cookie, logout=False):
    async with engine.begin() as db:
        row = (await db.execute(active().where(
            sessions.c.refresh_digest == security.digest(cookie)
        ).with_for_update(of=sessions))).mappings().first()
        if not row:
            raise HTTPException(401, "Please sign in again.")
        change = sessions.update().where(sessions.c.id == row["sid"])
        if logout:
            await db.execute(change.values(revoked_at=func.now()))
            return
        token, hashed = security.refresh_pair()
        await db.execute(change.values(refresh_digest=hashed))
        return issued(row, row["sid"], token)


async def current(token):
    ids = security.claims(token)
    if ids:
        async with engine.connect() as db:
            row = (await db.execute(active().where(
                users.c.id == ids[0], sessions.c.id == ids[1]))).mappings().first()
            if row:
                return public(row)
    raise HTTPException(401, "Please sign in again.")


def waiting():
    return (users.c.role == "volunteer") & (users.c.application == "pending") & users.c.deleted_at.is_(None)


async def applications():
    async with engine.connect() as db:
        result = await db.execute(select(users.c.id, users.c.display_name, users.c.email, users.c.created_at)
                                  .where(waiting()).order_by(users.c.created_at))
        return [dict(row) for row in result.mappings()]


async def review(uid, approve):
    async with engine.begin() as db:
        changed = await db.scalar(users.update().where(waiting(), users.c.id == uid)
                                  .values(active=approve, application=None if approve else "rejected")
                                  .returning(users.c.id))
        if not changed:
            raise HTTPException(409, "Application is no longer pending.")
