from sqlalchemy import (CheckConstraint, Column, DateTime, ForeignKey, Index,
                        Integer, String, Table, UniqueConstraint, Uuid, text)

from core.database import Base
from models.identity import common

assignments = Table(
    "assignments", Base.metadata, *common(),
    Column("incident_id", ForeignKey("incidents.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("volunteer_id", ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("assigned_by", ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("request_key", Uuid, nullable=False),
    Column("request_version", Integer, nullable=False),
    Column("status", String(20), nullable=False, server_default="offered"),
    Column("completed_at", DateTime(timezone=True)),
    UniqueConstraint("assigned_by", "request_key", name="uq_assignment_request"),
    CheckConstraint("status IN ('offered','accepted','in_progress','completed','declined')",
                    name="assignment_status"),
)

for field in ("incident_id", "volunteer_id"):
    Index("uq_active_" + field, assignments.c[field], unique=True,
          postgresql_where=text("status IN ('offered','accepted','in_progress')"))
