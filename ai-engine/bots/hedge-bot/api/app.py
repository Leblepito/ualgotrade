"""
Hedge Bot API
==============
Çapraz piyasa hedge stratejisi.
Spot-long + Futures-short veya cross-exchange spread.
"""

import os
from datetime import datetime, timezone
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from strategy.hedge_manager import HedgeManager

hedge = HedgeManager()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Hedge Bot starting...")
    yield
    logger.info("Hedge Bot shutting down...")
    await hedge.stop()


app = FastAPI(
    title="uAlgoTrade Hedge Bot",
    description="Cross-market hedging strategy",
    version="0.1.0",
    lifespan=lifespan,
)

origins = os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "service": "u2algo-hedge-bot",
        "version": "0.1.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
async def root():
    return {
        "service": "uAlgoTrade Hedge Bot",
        "version": "0.1.0",
        "status": "running",
        "endpoints": {
            "health": "/health",
            "docs": "/docs",
            "bot_status": "/setups/bot/status",
            "bot_trades": "/setups/bot/trades",
            "bot_positions": "/setups/bot/positions",
            "bot_config": "/setups/bot/config",
            "bot_wallet": "/setups/bot/wallet",
            "bot_balance": "/setups/bot/balance",
        },
    }


# ---------------------------------------------------------------------------
# Bot control & data endpoints
# ---------------------------------------------------------------------------


@app.get("/setups/bot/status")
async def bot_status():
    return hedge.get_full_status()


@app.post("/setups/bot/start")
async def bot_start(config: dict = {}):
    await hedge.start(config)
    return {"ok": True, "status": "started"}


@app.post("/setups/bot/stop")
async def bot_stop():
    await hedge.stop()
    return {"ok": True, "status": "stopped"}


@app.get("/setups/bot/trades")
async def bot_trades():
    return {"trades": hedge.get_trades()}


@app.get("/setups/bot/positions")
async def bot_positions():
    return {"positions": hedge.get_positions()}


@app.get("/setups/bot/config")
async def bot_config():
    return hedge.get_config()


@app.patch("/setups/bot/config")
async def update_config(body: dict):
    hedge.update_config(body)
    return {"ok": True, "config": hedge.get_config()}


@app.get("/setups/bot/wallet")
async def bot_wallet():
    return hedge.get_wallet()


@app.get("/setups/bot/balance")
async def bot_balance():
    return hedge.get_balance()
