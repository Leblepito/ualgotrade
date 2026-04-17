"""
uAlgoTrade Bot — FastAPI Application
=====================================
Health check (Railway), REST API, WebSocket sinyal stream.
Bot loop lifespan içinde background task olarak başlar.
"""

import os
from datetime import datetime, timezone
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger

from api.bot_manager import BotManager
from api.ws_manager import WSManager
from api.routes import signals, trades, bot_ctrl, performance


# ─── Singletons ───────────────────────────────────────
bot_manager = BotManager()
ws_manager = WSManager()


# ─── Lifespan ─────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Uygulama açılırken bot + DB başlat, kapanırken temizle."""
    logger.info("🚀 uAlgoTrade API başlatılıyor...")

    # DB init (varsa)
    try:
        from db.database import init_db, close_db
        await init_db()
    except Exception as e:
        logger.warning(f"DB init atlandı: {e}")

    # WS broadcast'ini bot_manager'a bağla
    bot_manager.on_signal = ws_manager.broadcast_signal
    bot_manager.on_trade = ws_manager.broadcast_trade

    await bot_manager.start()
    yield
    logger.info("🛑 uAlgoTrade API kapatılıyor...")
    await bot_manager.stop()

    # DB cleanup
    try:
        from db.database import close_db
        await close_db()
    except Exception:
        pass


# ─── FastAPI App ──────────────────────────────────────
app = FastAPI(
    title="uAlgoTrade Bot API",
    description="Elliott Wave + Smart Money Concepts Trading Bot",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
origins = os.environ.get(
    "CORS_ORIGINS", "http://localhost:3000"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routers ──────────────────────────────────────────
app.include_router(signals.router, prefix="/api/v1", tags=["Signals"])
app.include_router(trades.router, prefix="/api/v1", tags=["Trades"])
app.include_router(bot_ctrl.router, prefix="/api/v1", tags=["Bot Control"])
app.include_router(performance.router, prefix="/api/v1", tags=["Performance"])


# ─── Health Check (Railway zorunlu) ──────────────────
@app.get("/health", tags=["System"])
async def health():
    return {
        "status": "healthy",
        "service": "u2algo-bot",
        "version": "1.0.0",
        "bot_running": bot_manager.is_running,
        "trading_mode": os.environ.get("TRADING_MODE", "paper"),
        "uptime_seconds": bot_manager.uptime_seconds,
        "cycle_count": bot_manager.cycle_count,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/", tags=["System"])
async def root():
    return {
        "service": "uAlgoTrade Bot API",
        "version": "1.0.0",
        "endpoints": {
            "health": "/health",
            "docs": "/docs",
            "signals": "/api/v1/signals",
            "trades": "/api/v1/trades",
            "bot": "/api/v1/bot/status",
            "performance": "/api/v1/performance",
            "ws_signals": "/ws/signals",
            "ws_trades": "/ws/trades",
        },
    }


# ─── WebSocket Endpoints ─────────────────────────────
@app.websocket("/ws/signals")
async def ws_signals(websocket: WebSocket):
    """Real-time sinyal stream."""
    await ws_manager.connect(websocket, "signals")
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, "signals")


@app.websocket("/ws/trades")
async def ws_trades(websocket: WebSocket):
    """Real-time trade update stream."""
    await ws_manager.connect(websocket, "trades")
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, "trades")
