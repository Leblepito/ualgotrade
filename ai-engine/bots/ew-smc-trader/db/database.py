"""
Database Connection
====================
Railway'in sağladığı DATABASE_URL ile PostgreSQL bağlantısı.
Async engine + session factory.
"""

import os
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase
from loguru import logger


class Base(DeclarativeBase):
    """Tüm modellerin base class'ı."""
    pass


def _get_database_url() -> str:
    """DATABASE_URL'yi al ve asyncpg formatına çevir. Private URL tercih edilir."""
    url = os.environ.get("DATABASE_PRIVATE_URL") or os.environ.get("DATABASE_URL", "")

    if not url:
        logger.warning("DATABASE_URL tanımlı değil — DB devre dışı")
        return ""

    # Railway postgres:// → postgresql+asyncpg://
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)

    return url


# ── Engine & Session Factory ──────────────────────────

_engine = None
_session_factory = None


def get_engine():
    global _engine
    if _engine is None:
        url = _get_database_url()
        if not url:
            return None
        _engine = create_async_engine(
            url,
            echo=False,
            pool_size=5,
            max_overflow=10,
            pool_pre_ping=True,
        )
    return _engine


def get_session_factory():
    global _session_factory
    if _session_factory is None:
        engine = get_engine()
        if not engine:
            return None
        _session_factory = async_sessionmaker(
            engine, class_=AsyncSession, expire_on_commit=False
        )
    return _session_factory


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency — DB session."""
    factory = get_session_factory()
    if factory is None:
        raise RuntimeError("Database yapılandırılmamış")
    async with factory() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """Tabloları oluştur (development / ilk deploy için)."""
    engine = get_engine()
    if engine is None:
        logger.info("DATABASE_URL yok, DB init atlanıyor")
        return

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("✅ Veritabanı tabloları oluşturuldu")


async def close_db():
    """Engine'i kapat."""
    global _engine
    if _engine:
        await _engine.dispose()
        _engine = None
