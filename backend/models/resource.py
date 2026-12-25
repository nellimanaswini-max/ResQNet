from sqlalchemy import (CheckConstraint, Column, ForeignKey, Integer, String, Table,
                        UniqueConstraint, Uuid)

from core.database import Base
from models.identity import common

resources = Table(
    "resources", Base.metadata, *common(),
    Column("name", String(120), nullable=False),
    Column("unit", String(40), nullable=False),
    Column("depot", String(120), nullable=False),
    Column("on_hand", Integer, nullable=False),
    Column("version", Integer, nullable=False, server_default="1"),
    UniqueConstraint("name", "unit", "depot", name="uq_resource_depot"),
    CheckConstraint("on_hand >= 0", name="nonnegative_stock"),
)

allocations = Table(
    "allocations", Base.metadata, *common(),
    Column("incident_id", ForeignKey("incidents.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("resource_id", ForeignKey("resources.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("allocated_by", ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True),
    Column("quantity", Integer, nullable=False),
    Column("status", String(16), nullable=False, server_default="reserved"),
    Column("request_key", Uuid, nullable=False),
    Column("request_version", Integer, nullable=False),
    UniqueConstraint("allocated_by", "request_key", name="uq_allocation_request"),
    CheckConstraint("quantity > 0", name="positive_allocation"),
    CheckConstraint("status IN ('reserved','released','consumed')", name="allocation_status"),
)
