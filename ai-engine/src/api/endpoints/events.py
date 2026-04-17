"""Server-Sent Events endpoint for real-time bot status updates."""

import asyncio
import json
import logging
import time

from fastapi import APIRouter
from starlette.responses import StreamingResponse

logger = logging.getLogger(__name__)
router = APIRouter()

# Simple event bus — producers append events, SSE consumers read them
_event_queue: asyncio.Queue = asyncio.Queue(maxsize=100)


async def publish_event(event_type: str, data: dict):
    """Publish an event to all SSE consumers."""
    event = {"type": event_type, "data": data, "timestamp": time.time()}
    try:
        _event_queue.put_nowait(event)
    except asyncio.QueueFull:
        # Drop oldest event
        try:
            _event_queue.get_nowait()
        except asyncio.QueueEmpty:
            pass
        _event_queue.put_nowait(event)


async def _event_generator():
    """Generate SSE events for a single client."""
    yield f"data: {json.dumps({'type': 'connected', 'timestamp': time.time()})}\n\n"

    while True:
        try:
            event = await asyncio.wait_for(_event_queue.get(), timeout=30)
            yield f"data: {json.dumps(event)}\n\n"
        except asyncio.TimeoutError:
            # Send heartbeat to keep connection alive
            yield f": heartbeat\n\n"
        except asyncio.CancelledError:
            break


@router.get("/events")
async def sse_events():
    """SSE endpoint for real-time bot events.

    Event types:
    - bot_status: Bot started/stopped/error
    - order_filled: SL/TP order was filled
    - position_opened: New position opened
    - position_closed: Position closed
    - wallet_update: Wallet balance changed
    """
    return StreamingResponse(
        _event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
