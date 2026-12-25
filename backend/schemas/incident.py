from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class IncidentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)
    category: Literal["flood", "fire", "medical", "food_water", "shelter", "blocked_road", "other"]
    description: str = Field(min_length=5, max_length=2000, pattern=r"^[^\x00]+$")
    latitude: float = Field(ge=-90, le=90, strict=True)
    longitude: float = Field(ge=-180, le=180, strict=True)
    location_label: str = Field(min_length=2, max_length=180, pattern=r"^[^\x00]+$")
