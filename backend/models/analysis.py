from sqlalchemy import CheckConstraint, Column, ForeignKey, Integer, String, Table

from core.database import Base
from models.identity import common

analyses = Table(
    "analyses", Base.metadata, *common(),
    Column("incident_id", ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, unique=True),
    Column("state", String(16), nullable=False, server_default="queued", index=True),
    Column("model", String(120), nullable=False),
    Column("attempts", Integer, nullable=False, server_default="0"),
    Column("suggested_priority", String(12)),
    Column("rationale", String(500)),
    Column("decision", String(16)),
    CheckConstraint("state IN ('queued','running','failed','ready','skipped')", name="analysis_state"),
    CheckConstraint("decision IN ('manual','matched','overridden')", name="analysis_decision"),
    CheckConstraint("suggested_priority IN ('low','medium','high','critical')", name="analysis_priority"),
)
