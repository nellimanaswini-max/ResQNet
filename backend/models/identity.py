from sqlalchemy import (Boolean, UniqueConstraint, CheckConstraint, Column, DateTime, ForeignKey,
                        String, Table, Uuid, func)
from uuid import uuid4

from core.database import Base


def common():
    return [
        Column("id", Uuid, primary_key=True, default=uuid4),
        Column("created_at", DateTime(timezone=True), nullable=False, server_default=func.now()),
        Column("updated_at", DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()),
    ]


users = Table(
    "users", Base.metadata, *common(),
    Column("email", String(254), nullable=False, unique=True),
    Column("display_name", String(80), nullable=False),
    Column("password_hash", String(128), nullable=False),
    Column("role", String(16), nullable=False),
    Column("owner", Boolean),
    UniqueConstraint("owner", name="one_owner"),
    CheckConstraint("owner IS NULL OR (owner AND role='operations')", name="owner_role"),
    Column("application", String(10)),
    CheckConstraint("application IS NULL OR (role='volunteer' AND NOT active AND application IN ('pending','rejected'))",
                    name="review_state"),
    Column("available", Boolean, nullable=False, server_default="false"),
    Column("active", Boolean, nullable=False, server_default="true"),
    Column("deleted_at", DateTime(timezone=True)),
    CheckConstraint("role IN ('citizen','volunteer','operations')", name="valid_role"),
)

sessions = Table(
    "sessions", Base.metadata, *common(),
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("refresh_digest", String(64), nullable=False, unique=True),
    Column("expires_at", DateTime(timezone=True), nullable=False),
    Column("revoked_at", DateTime(timezone=True)),
)
