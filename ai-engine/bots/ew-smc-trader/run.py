#!/usr/bin/env python3
"""
uAlgoTrade Bot — Railway Entry Point
FastAPI API server + Trading Bot background task.

Bu dosya Railway'in CMD olarak çalıştırdığı tek entry point.
FastAPI sunucusu açılır, lifespan içinde bot loop arka planda başlar.
"""

import os
import sys
from pathlib import Path

# Proje kök dizinini ayarla
PROJECT_ROOT = Path(__file__).parent
os.chdir(PROJECT_ROOT)
sys.path.insert(0, str(PROJECT_ROOT))

import uvicorn
from loguru import logger


def main():
    """Uvicorn ile FastAPI'yi başlat."""
    port = int(os.environ.get("PORT", 8080))
    host = os.environ.get("HOST", "0.0.0.0")
    log_level = os.environ.get("LOG_LEVEL", "info").lower()

    logger.info(f"🚀 uAlgoTrade starting on {host}:{port}")

    uvicorn.run(
        "api.app:app",
        host=host,
        port=port,
        reload=False,
        log_level=log_level,
        access_log=True,
        timeout_keep_alive=65,
    )


if __name__ == "__main__":
    main()
