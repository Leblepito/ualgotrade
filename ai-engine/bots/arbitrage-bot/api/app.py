"""
Arbitrage Bot API
==================
CEX-CEX ve CEX-DEX fiyat arbitrajı.
Triangular arbitrage, cross-exchange spread.
"""

import os
from datetime import datetime, timezone
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("⚡ Arbitrage Bot başlatılıyor...")
    # TODO: ArbManager().start()
    yield
    logger.info("⚡ Arbitrage Bot kapatılıyor...")


app = FastAPI(
    title="uAlgoTrade Arbitrage Bot",
    description="Cross-exchange & triangular arbitrage",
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
        "service": "u2algo-arbitrage-bot",
        "version": "0.1.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
async def root():
    return {
        "service": "uAlgoTrade Arbitrage Bot",
        "version": "0.1.0",
        "status": "skeleton — geliştirme aşamasında",
    }
