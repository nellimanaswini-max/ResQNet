import hashlib
import secrets
from datetime import datetime, timezone, timedelta
from uuid import UUID

from jose import jwt, JWTError

from core.config import settings


def refresh_pair():
    token = secrets.token_urlsafe(48)
    return token, digest(token)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def access_token(user_id, session_id):
    return jwt.encode({
        "sub": str(user_id), "sid": str(session_id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes),
    }, settings.jwt_secret_key, algorithm="HS256")


def claims(token):
    try:
        data = jwt.decode(token, settings.jwt_secret_key, algorithms=["HS256"],
                          options={"require_exp": True, "require_sub": True})
        return UUID(data["sub"]), UUID(data["sid"])
    except (JWTError, ValueError, KeyError, TypeError, AttributeError):
        return None
