from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Suggestion(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    priority: Literal["low", "medium", "high", "critical"]
    rationale: str = Field(min_length=1, max_length=500, pattern=r"^[^\x00]+$")
