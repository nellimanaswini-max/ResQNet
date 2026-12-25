import asyncio
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect

from core.config import settings
from routers.auth import identity, result
from schemas.dispatch import Command
from services import auth, live, notifications

router = APIRouter(tags=["Notifications"])


class Read(Command):
    read: Literal[True]


@router.get("/notifications")
async def listing(unread: bool = False, page: int = Query(1, ge=1),
                  limit: int = Query(20, ge=1, le=100), user=Depends(identity)):
    return result(await notifications.listing(user, unread, page, limit))


@router.patch("/notifications")
async def read_all(data: Read, user=Depends(identity)):
    return result(await notifications.mark_read(user["id"]))


@router.patch("/notifications/{notification_id}")
async def read_one(notification_id: UUID, data: Read, user=Depends(identity)):
    return result(await notifications.mark_read(user["id"], notification_id))


@router.websocket("/ws")
async def socket(ws: WebSocket):
    if ws.headers.get("origin") not in settings.cors_origins:
        await ws.close(code=1008)
        return
    await ws.accept()
    try:
        frame = await asyncio.wait_for(ws.receive_json(), timeout=8)
        token = frame.get("access_token") if isinstance(frame, dict) else None
        if not isinstance(token, str) or len(token) > 4096:
            raise HTTPException(401)
        user = await auth.current(token)
        with live.subscribe(user) as queue:
            await ws.send_json({"type": "sync"})
            disconnected = asyncio.create_task(ws.receive())
            try:
                while True:
                    update = asyncio.create_task(queue.get())
                    try:
                        done, _ = await asyncio.wait([update, disconnected], timeout=20,
                                                     return_when=asyncio.FIRST_COMPLETED)
                        if disconnected in done:
                            if disconnected.result()["type"] != "websocket.disconnect":
                                await ws.close(code=1008)
                            return
                        kind = update.result() if update in done else "heartbeat"
                    finally:
                        update.cancel()
                    current = await auth.current(token)
                    if current["id"] != user["id"] or current["role"] != user["role"]:
                        raise HTTPException(401)
                    await ws.send_json({"type": kind})
            finally:
                disconnected.cancel()
    except (HTTPException, ValueError, TimeoutError, KeyError):
        await ws.close(code=4401)
    except (WebSocketDisconnect, OSError):
        return
