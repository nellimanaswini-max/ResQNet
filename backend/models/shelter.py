from sqlalchemy import Boolean, CheckConstraint, Column, Float, Integer, String, Table

from core.database import Base
from models.identity import common

shelters = Table(
    "shelters", Base.metadata, *common(),
    Column("name", String(120), nullable=False),
    Column("address", String(240), nullable=False),
    Column("latitude", Float, nullable=False),
    Column("longitude", Float, nullable=False),
    Column("capacity", Integer, nullable=False),
    Column("occupied", Integer, nullable=False),
    Column("is_open", Boolean, nullable=False, index=True),
    Column("version", Integer, nullable=False, server_default="1"),
    CheckConstraint("capacity > 0 AND occupied BETWEEN 0 AND capacity", name="valid_shelter_counts"),
    CheckConstraint("latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180",
                    name="valid_shelter_coordinates"),
)
