"""
Shared Database Base
=====================
Tüm botlar aynı PostgreSQL'i paylaşır.
Her bot kendi tablo prefix'ini kullanır.
"""

import os
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase
from loguru import logger

_engines: dict[str, any] = {}
_factories: dict[str, any] = {}


class BotBase(DeclarativeBase):
    """Tüm bot modellerinin base class'ı."""
    pass


def get_db_url() -> str:
    """DATABASE_URL al, asyncpg formatına çevir. Private URL tercih edilir (egress ücreti yok)."""
    url = os.environ.get("DATABASE_PRIVATE_URL") or os.environ.get("DATABASE_URL", "")
    if not url:
        return ""
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url


def get_engine(bot_name: str = "default"):
    """Bot'a özel veya paylaşımlı engine."""
    if bot_name not in _engines:
        url = get_db_url()
        if not url:
            return None
        _engines[bot_name] = create_async_engine(
            url, echo=False, pool_size=3, max_overflow=5, pool_pre_ping=True
        )
    return _engines[bot_name]


def get_session_factory(bot_name: str = "default"):
    if bot_name not in _factories:
        engine = get_engine(bot_name)
        if not engine:
            return None
        _factories[bot_name] = async_sessionmaker(
            engine, class_=AsyncSession, expire_on_commit=False
        )
    return _factories[bot_name]


async def init_tables(bot_name: str = "default"):
    """Tabloları oluştur."""
    engine = get_engine(bot_name)
    if not engine:
        logger.info("DB URL yok, init atlanıyor")
        return
    async with engine.begin() as conn:
        await conn.run_sync(BotBase.metadata.create_all)
    logger.info(f"✅ {bot_name} tabloları hazır")


async def close_all():
    """Tüm engine'leri kapat."""
    for name, engine in _engines.items():
        await engine.dispose()
    _engines.clear()
    _factories.clear()
