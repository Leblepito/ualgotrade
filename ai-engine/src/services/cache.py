"""In-memory TTL cache with automatic expiration.

Provides a simple key-value cache with configurable TTL per entry.
Thread-safe via asyncio.Lock. Falls back gracefully — cache miss
returns None, never raises.

TTL Presets:
- INDICATOR: 60s (same symbol+timeframe computation)
- SIGNAL: 30s (signal v2 results)
- PERFORMANCE: 300s (5min for metrics)
- EDUCATION: 3600s (1hr for static content)
"""

import asyncio
import logging
import time
from typing import Any

logger = logging.getLogger(__name__)


class TTLCache:
    """Async-safe in-memory cache with per-key TTL."""

    # TTL presets (seconds)
    INDICATOR = 60
    SIGNAL = 30
    PERFORMANCE = 300
    EDUCATION = 3600

    def __init__(self, default_ttl: int = 60, max_size: int = 1000):
        self._store: dict[str, tuple[Any, float]] = {}  # key → (value, expires_at)
        self._default_ttl = default_ttl
        self._max_size = max_size
        self._lock = asyncio.Lock()
        self._hits = 0
        self._misses = 0

    async def get(self, key: str) -> Any | None:
        """Get a cached value. Returns None if expired or missing."""
        async with self._lock:
            entry = self._store.get(key)
            if entry is None:
                self._misses += 1
                return None
            value, expires_at = entry
            if time.monotonic() > expires_at:
                del self._store[key]
                self._misses += 1
                return None
            self._hits += 1
            return value

    async def set(self, key: str, value: Any, ttl: int | None = None) -> None:
        """Set a cache entry with optional TTL override."""
        async with self._lock:
            # Evict expired entries if at capacity
            if len(self._store) >= self._max_size:
                self._evict_expired()
            # Still at capacity after eviction → remove oldest
            if len(self._store) >= self._max_size:
                oldest_key = min(self._store, key=lambda k: self._store[k][1])
                del self._store[oldest_key]

            effective_ttl = ttl if ttl is not None else self._default_ttl
            self._store[key] = (value, time.monotonic() + effective_ttl)

    async def invalidate(self, key: str) -> bool:
        """Remove a specific key. Returns True if key existed."""
        async with self._lock:
            return self._store.pop(key, None) is not None

    async def invalidate_prefix(self, prefix: str) -> int:
        """Remove all keys matching a prefix. Returns count removed."""
        async with self._lock:
            keys_to_remove = [k for k in self._store if k.startswith(prefix)]
            for k in keys_to_remove:
                del self._store[k]
            return len(keys_to_remove)

    async def clear(self) -> None:
        """Remove all entries."""
        async with self._lock:
            self._store.clear()

    def stats(self) -> dict:
        """Return cache statistics."""
        total = self._hits + self._misses
        return {
            "size": len(self._store),
            "max_size": self._max_size,
            "hits": self._hits,
            "misses": self._misses,
            "hit_rate": round(self._hits / total, 4) if total > 0 else 0.0,
            "default_ttl": self._default_ttl,
        }

    def _evict_expired(self) -> None:
        """Remove expired entries (called under lock)."""
        now = time.monotonic()
        expired = [k for k, (_, exp) in self._store.items() if now > exp]
        for k in expired:
            del self._store[k]


# Global singleton
cache = TTLCache(default_ttl=60, max_size=2000)


def cache_key(prefix: str, *parts: str) -> str:
    """Build a consistent cache key from parts."""
    return f"{prefix}:{':'.join(str(p) for p in parts)}"
