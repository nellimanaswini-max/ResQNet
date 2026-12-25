import asyncio
import logging
from contextlib import contextmanager

import psycopg
from sqlalchemy import func, select
from sqlalchemy.engine import make_url

from core.config import settings

logger = logging.getLogger(__name__)
CHANNEL = "resqnet_updates"
streams = {}


async def signal(db, audience, kind):
    # PostgreSQL defers NOTIFY until this transaction commits.
    await db.execute(select(func.pg_notify(CHANNEL, f"{audience}:{kind}")))


@contextmanager
def subscribe(user):
    queue = asyncio.Queue(maxsize=32)
    streams[queue] = {str(user["id"]), user["role"], "everyone"}
    try:
        yield queue
    finally:
        streams.pop(queue, None)


def broadcast(audience, kind):
    for queue, targets in streams.items():
        if audience in targets:
            if queue.full():
                while not queue.empty():
                    queue.get_nowait()
                queue.put_nowait("sync")
            else:
                queue.put_nowait(kind)


async def listen():
    url = make_url(settings.database_url).set(drivername="postgresql")
    while True:
        try:
            async with await psycopg.AsyncConnection.connect(
                url.render_as_string(hide_password=False), autocommit=True, connect_timeout=5
            ) as connection:
                await connection.execute("LISTEN resqnet_updates")
                broadcast("everyone", "sync")
                async for event in connection.notifies():
                    target, _, kind = event.payload.partition(":")
                    if kind in {"incident.updated", "assignment.updated", "notification.created",
                                "notification.read", "shelter.updated", "stock.updated", "roster.updated"}:
                        broadcast(target, kind)
        except Exception as exc:
            logger.warning("Notification listener reconnecting (%s)", type(exc).__name__)
            broadcast("everyone", "offline")
            await asyncio.sleep(3)
