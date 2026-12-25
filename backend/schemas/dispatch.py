from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Versioned(Command):
    version: int = Field(ge=1, strict=True)


class Review(Versioned):
    volunteer_brief: str | None = Field(default=None, min_length=1, max_length=250, pattern=r"^[^\x00]+$")
    displayed_priority: Literal["low", "medium", "high", "critical"] | None = None
    priority: Literal["low", "medium", "high", "critical"]
    review_reason: str = Field(min_length=1, max_length=500, pattern=r"^[^\x00]+$")


class Offer(Versioned):
    volunteer_id: UUID


class Resolution(Command):
    version: int | None = None
    public_summary: str = Field(min_length=1, max_length=500, pattern=r"^[^\x00]+$")
