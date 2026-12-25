from sqlalchemy import Column, DateTime, ForeignKey, Index, Table, UniqueConstraint

from core.database import Base
from models.identity import common

notifications = Table(
    "notifications", Base.metadata, *common(),
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
    Column("event_id", ForeignKey("incident_events.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("read_at", DateTime(timezone=True)),
    UniqueConstraint("user_id", "event_id", name="uq_notification_recipient"),
)
Index("ix_notification_inbox", notifications.c.user_id, notifications.c.read_at,
      notifications.c.created_at)
