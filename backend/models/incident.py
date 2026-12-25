from sqlalchemy import (Boolean, CheckConstraint, Column, DateTime, Float, ForeignKey, Integer,
                        String, Table, UniqueConstraint, Uuid)

from core.database import Base
from models.identity import common

incidents = Table(
    "incidents", Base.metadata, *common(),
    Column("community", Boolean, nullable=False, server_default="true"),
    Column("citizen_id", ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("request_key", Uuid, nullable=False),
    Column("category", String(32), nullable=False),
    Column("description", String(2000), nullable=False),
    Column("location_label", String(180), nullable=False),
    Column("latitude", Float, nullable=False),
    Column("longitude", Float, nullable=False),
    Column("status", String(24), nullable=False, server_default="reported", index=True),
    Column("volunteer_brief", String(250)),
    Column("review_reason", String(500)),
    Column("reviewed_by", ForeignKey("users.id", ondelete="RESTRICT"), index=True),
    Column("resolved_at", DateTime(timezone=True)),
    Column("public_summary", String(500)),
    Column("priority", String(12)),
    Column("version", Integer, nullable=False, server_default="1"),
    UniqueConstraint("citizen_id", "request_key", name="uq_citizen_request"),
    CheckConstraint("latitude BETWEEN -90 AND 90", name="valid_latitude"),
    CheckConstraint("longitude BETWEEN -180 AND 180", name="valid_longitude"),
)

events = Table(
    "incident_events", Base.metadata, *common(),
    Column("incident_id", ForeignKey("incidents.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("actor_id", ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("status", String(24), nullable=False),
    Column("public_message", String(500), nullable=False),
)
