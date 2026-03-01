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


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🛡️ Hedge Bot başlatılıyor...")
    # TODO: HedgeManager().start()
    yield
    logger.info("🛡️ Hedge Bot kapatılıyor...")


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
        "service": "ualgotrade-hedge-bot",
        "version": "0.1.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
async def root():
    return {
        "service": "uAlgoTrade Hedge Bot",
        "version": "0.1.0",
        "status": "skeleton — geliştirme aşamasında",
        "endpoints": {
            "health": "/health",
            "docs": "/docs",
        },
    }
