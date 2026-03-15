"""Uptime monitor — checks backend + frontend health every 5 minutes.

Sends Telegram alert when a service goes down or comes back up.
Runs as an asyncio background task inside AI Engine.
"""

import asyncio
import logging
import time

import httpx

from src.config import settings
from src.services.telegram_notifier import send_alert

logger = logging.getLogger(__name__)

# Services to monitor
SERVICES = [
    {"name": "Frontend", "url": "https://u2algo.com", "emoji": "🌐"},
    {"name": "Backend API", "url": "https://u2algo.com/api/auth/signin", "emoji": "⚙️", "method": "OPTIONS"},
    {"name": "AI Engine", "url": "http://localhost:8000/health", "emoji": "🤖"},
]

CHECK_INTERVAL = 300  # 5 minutes
TIMEOUT = 15  # seconds per check
MAX_CONSECUTIVE_FAILURES = 2  # Alert after 2 consecutive failures (avoids flaky alerts)

# State tracking
_service_state: dict[str, dict] = {}
_monitor_task: asyncio.Task | None = None
_running = False


async def _check_service(client: httpx.AsyncClient, service: dict) -> bool:
    """Check if a service is reachable. Returns True if healthy."""
    try:
        method = service.get("method", "GET")
        if method == "OPTIONS":
            r = await client.options(service["url"], timeout=TIMEOUT)
        else:
            r = await client.get(service["url"], timeout=TIMEOUT)
        return r.status_code < 500
    except Exception:
        return False


async def _monitor_loop():
    """Background loop: check all services every CHECK_INTERVAL seconds."""
    global _running

    # Initialize state
    for svc in SERVICES:
        _service_state[svc["name"]] = {
            "healthy": True,
            "consecutive_failures": 0,
            "last_check": 0,
            "last_alert": 0,
        }

    logger.info("Uptime monitor started — checking %d services every %ds", len(SERVICES), CHECK_INTERVAL)

    # Wait 30s before first check (let services start)
    await asyncio.sleep(30)

    while _running:
        try:
            async with httpx.AsyncClient(timeout=TIMEOUT, follow_redirects=True) as client:
                for svc in SERVICES:
                    name = svc["name"]
                    state = _service_state[name]
                    healthy = await _check_service(client, svc)
                    state["last_check"] = time.time()

                    if healthy:
                        if not state["healthy"] and state["consecutive_failures"] >= MAX_CONSECUTIVE_FAILURES:
                            # Service recovered — send recovery alert
                            downtime = time.time() - state.get("down_since", time.time())
                            mins = int(downtime / 60)
                            await send_alert(
                                f"✅ <b>{svc['emoji']} {name} RECOVERED</b>\n"
                                f"Service is back online after ~{mins}min downtime."
                            )
                            logger.info("Service recovered: %s (was down %d min)", name, mins)

                        state["healthy"] = True
                        state["consecutive_failures"] = 0

                    else:
                        state["consecutive_failures"] += 1

                        if state["consecutive_failures"] == MAX_CONSECUTIVE_FAILURES:
                            # Just hit threshold — send down alert
                            state["healthy"] = False
                            state["down_since"] = time.time()
                            state["last_alert"] = time.time()
                            await send_alert(
                                f"🔴 <b>{svc['emoji']} {name} DOWN</b>\n"
                                f"URL: <code>{svc['url']}</code>\n"
                                f"Failed {MAX_CONSECUTIVE_FAILURES} consecutive checks."
                            )
                            logger.error("Service DOWN: %s (%s)", name, svc["url"])

                        elif state["consecutive_failures"] > MAX_CONSECUTIVE_FAILURES:
                            # Still down — remind every 30 minutes
                            if time.time() - state["last_alert"] > 1800:
                                down_mins = int((time.time() - state.get("down_since", time.time())) / 60)
                                await send_alert(
                                    f"🔴 <b>{svc['emoji']} {name} STILL DOWN</b> ({down_mins}min)\n"
                                    f"URL: <code>{svc['url']}</code>"
                                )
                                state["last_alert"] = time.time()

        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error("Uptime monitor error: %s", e)

        await asyncio.sleep(CHECK_INTERVAL)


async def start_uptime_monitor():
    """Start the uptime monitor background task."""
    global _monitor_task, _running

    if not settings.telegram_bot_token or not settings.telegram_chat_id:
        logger.info("Uptime monitor skipped — Telegram not configured")
        return

    _running = True
    _monitor_task = asyncio.create_task(_monitor_loop(), name="uptime_monitor")
    logger.info("Uptime monitor task created")


async def stop_uptime_monitor():
    """Stop the uptime monitor."""
    global _monitor_task, _running
    _running = False
    if _monitor_task and not _monitor_task.done():
        _monitor_task.cancel()
        try:
            await asyncio.wait_for(_monitor_task, timeout=5)
        except (asyncio.CancelledError, asyncio.TimeoutError):
            pass
    _monitor_task = None


def get_uptime_status() -> list[dict]:
    """Get current status of all monitored services."""
    return [
        {
            "name": svc["name"],
            "url": svc["url"],
            "healthy": _service_state.get(svc["name"], {}).get("healthy", True),
            "consecutive_failures": _service_state.get(svc["name"], {}).get("consecutive_failures", 0),
            "last_check": _service_state.get(svc["name"], {}).get("last_check", 0),
        }
        for svc in SERVICES
    ]
