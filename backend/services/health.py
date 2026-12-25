import asyncio

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from core.database import engine


async def ready() -> bool:
    try:
        async with asyncio.timeout(5), engine.connect() as connection:
            return bool(await connection.scalar(text(
                "SELECT EXISTS (SELECT 1 FROM alembic_version)"
            )))
    except (SQLAlchemyError, OSError, TimeoutError):
        return False
