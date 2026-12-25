from pydantic import Field, StrictBool, model_validator

from schemas.dispatch import Command, Versioned


class ShelterCreate(Command):
    name: str = Field(min_length=1, max_length=120, pattern=r"^[^\x00]+$")
    address: str = Field(min_length=1, max_length=240, pattern=r"^[^\x00]+$")
    latitude: float = Field(ge=-90, le=90, strict=True)
    longitude: float = Field(ge=-180, le=180, strict=True)
    capacity: int = Field(ge=1, le=2147483647, strict=True)
    occupied: int = Field(ge=0, le=2147483647, strict=True)
    is_open: StrictBool


class ShelterUpdate(Versioned):
    capacity: int | None = Field(default=None, ge=1, le=2147483647, strict=True)
    occupied: int | None = Field(default=None, ge=0, le=2147483647, strict=True)
    is_open: StrictBool | None = None

    @model_validator(mode="after")
    def changed(self):
        fields = self.model_fields_set - {"version"}
        if not fields or any(getattr(self, key) is None for key in fields):
            raise ValueError("Supply a capacity, occupancy or open status.")
        return self
