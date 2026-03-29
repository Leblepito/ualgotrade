"""Tests for TTL Cache, Event Streamer, and Warmup endpoints."""

import asyncio
import pytest
import time
from unittest.mock import AsyncMock, patch

from src.services.cache import TTLCache, cache, cache_key
from src.services.event_streamer import EventStreamer


# ── TTL Cache Tests ──────────────────────────────────────────

class TestTTLCache:
    @pytest.fixture
    def fresh_cache(self):
        return TTLCache(default_ttl=5, max_size=10)

    @pytest.mark.asyncio
    async def test_set_and_get(self, fresh_cache):
        await fresh_cache.set("key1", "value1")
        result = await fresh_cache.get("key1")
        assert result == "value1"

    @pytest.mark.asyncio
    async def test_miss(self, fresh_cache):
        result = await fresh_cache.get("nonexistent")
        assert result is None

    @pytest.mark.asyncio
    async def test_ttl_expiry(self, fresh_cache):
        await fresh_cache.set("key1", "value1", ttl=0)  # Immediate expiry
        # Need tiny delay for monotonic clock
        await asyncio.sleep(0.01)
        result = await fresh_cache.get("key1")
        assert result is None

    @pytest.mark.asyncio
    async def test_invalidate(self, fresh_cache):
        await fresh_cache.set("key1", "value1")
        removed = await fresh_cache.invalidate("key1")
        assert removed is True
        assert await fresh_cache.get("key1") is None

    @pytest.mark.asyncio
    async def test_invalidate_missing(self, fresh_cache):
        removed = await fresh_cache.invalidate("nonexistent")
        assert removed is False

    @pytest.mark.asyncio
    async def test_invalidate_prefix(self, fresh_cache):
        await fresh_cache.set("indicator:BTC:1h", "data1")
        await fresh_cache.set("indicator:ETH:1h", "data2")
        await fresh_cache.set("signal:BTC", "data3")
        count = await fresh_cache.invalidate_prefix("indicator:")
        assert count == 2
        assert await fresh_cache.get("signal:BTC") == "data3"

    @pytest.mark.asyncio
    async def test_max_size_eviction(self, fresh_cache):
        for i in range(15):  # max_size is 10
            await fresh_cache.set(f"key{i}", f"value{i}")
        assert len(fresh_cache._store) <= 10

    @pytest.mark.asyncio
    async def test_clear(self, fresh_cache):
        await fresh_cache.set("a", 1)
        await fresh_cache.set("b", 2)
        await fresh_cache.clear()
        assert await fresh_cache.get("a") is None
        assert await fresh_cache.get("b") is None

    def test_stats(self, fresh_cache):
        stats = fresh_cache.stats()
        assert "size" in stats
        assert "hits" in stats
        assert "misses" in stats
        assert "hit_rate" in stats

    @pytest.mark.asyncio
    async def test_hit_miss_counting(self, fresh_cache):
        await fresh_cache.set("key1", "val")
        await fresh_cache.get("key1")      # hit
        await fresh_cache.get("missing")   # miss
        stats = fresh_cache.stats()
        assert stats["hits"] == 1
        assert stats["misses"] == 1

    def test_cache_key_builder(self):
        key = cache_key("indicator", "BTCUSDT", "1h")
        assert key == "indicator:BTCUSDT:1h"

    @pytest.mark.asyncio
    async def test_complex_value(self, fresh_cache):
        data = {"symbol": "BTC", "values": [1, 2, 3], "nested": {"a": 1}}
        await fresh_cache.set("complex", data)
        result = await fresh_cache.get("complex")
        assert result == data


# ── Event Streamer Tests ─────────────────────────────────────

class TestEventStreamer:
    @pytest.fixture
    def streamer(self):
        return EventStreamer()

    def test_add_custom_event(self, streamer):
        streamer.add_custom_event("anomaly_detected", {"symbol": "BTC", "type": "volume_spike"})
        events = streamer.get_replay_events(60)
        assert len(events) == 1
        assert events[0]["type"] == "anomaly_detected"
        assert events[0]["data"]["symbol"] == "BTC"

    def test_replay_buffer_respects_time(self, streamer):
        # Add old event (fake buffer_ts)
        old_event = {"type": "old", "_buffer_ts": time.monotonic() - 600}
        streamer._replay_buffer.append(old_event)
        # Add recent event
        streamer.add_custom_event("recent", {"data": "new"})
        events = streamer.get_replay_events(300)  # Last 5 min
        assert len(events) == 1  # Only recent
        assert events[0]["type"] == "recent"

    def test_buffer_stats(self, streamer):
        stats = streamer.buffer_stats()
        assert stats["buffer_size"] == 0
        assert stats["buffer_max"] == 500
        assert stats["replay_window_seconds"] == 300

    def test_replay_strips_internal_ts(self, streamer):
        streamer.add_custom_event("test", {"x": 1})
        events = streamer.get_replay_events()
        assert "_buffer_ts" not in events[0]

    def test_multiple_events(self, streamer):
        for i in range(5):
            streamer.add_custom_event(f"event_{i}", {"i": i})
        events = streamer.get_replay_events()
        assert len(events) == 5


# ── API Endpoint Tests ───────────────────────────────────────

@pytest.mark.asyncio
async def test_warmup_endpoint(test_client):
    resp = await test_client.get("/warmup")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "warm"
    assert "warmup_ms" in data
    assert "checks" in data


@pytest.mark.asyncio
async def test_cache_stats_endpoint(test_client):
    resp = await test_client.get("/cache/stats")
    assert resp.status_code == 200
    data = resp.json()
    assert "size" in data
    assert "hits" in data
    assert "hit_rate" in data
