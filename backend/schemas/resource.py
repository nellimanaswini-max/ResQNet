from typing import Literal

from pydantic import Field
from uuid import UUID

from schemas.dispatch import Command, Versioned


class StockCreate(Command):
    name: str = Field(min_length=1, max_length=120, pattern=r"^[^\x00]+$")
    unit: str = Field(min_length=1, max_length=40, pattern=r"^[^\x00]+$")
    depot: str = Field(min_length=1, max_length=120, pattern=r"^[^\x00]+$")
    on_hand: int = Field(ge=0, le=2147483647, strict=True)


class StockUpdate(Versioned):
    on_hand: int = Field(ge=0, le=2147483647, strict=True)


class Reservation(Versioned):
    resource_id: UUID
    quantity: int = Field(gt=0, le=2147483647, strict=True)


class Settlement(Command):
    status: Literal["released", "consumed"]
