"""Tests for SharedWalletService singleton."""
from __future__ import annotations

import asyncio
import time


def test_singleton_instance():
    from src.services.shared_wallet import shared_wallet as w1
    from src.services.shared_wallet import shared_wallet as w2

    assert w1 is w2


def test_balance_update():
    from src.services.shared_wallet import SharedWalletService

    svc = SharedWalletService()
    svc.update(total_balance=1000.0, available_balance=800.0, positions=[{"symbol": "BTCUSDT"}])

    snap = svc.snapshot()
    assert snap["total_balance"] == 1000.0
    assert snap["available_balance"] == 800.0
    assert snap["positions"] == [{"symbol": "BTCUSDT"}]
    assert snap["last_update"] > 0


def test_stale_property():
    from src.services.shared_wallet import SharedWalletService

    svc = SharedWalletService()

    # Never updated → stale
    assert svc.stale is True

    # Just updated → not stale
    svc.update(total_balance=500.0, available_balance=500.0, positions=[])
    assert svc.stale is False

    # Simulate old update
    svc._last_update = time.time() - 60
    assert svc.stale is True


def test_positions_copy():
    from src.services.shared_wallet import SharedWalletService

    svc = SharedWalletService()
    original = [{"symbol": "ETHUSDT", "size": 1.0}]
    svc.update(total_balance=100.0, available_balance=50.0, positions=original)

    snap = svc.snapshot()
    # Mutating the snapshot must NOT affect internal state
    snap["positions"].append({"symbol": "HACK"})
    assert len(svc.snapshot()["positions"]) == 1

    # Mutating the original list must NOT affect internal state
    original.append({"symbol": "HACK2"})
    assert len(svc.snapshot()["positions"]) == 1


def test_concurrent_reads():
    from src.services.shared_wallet import SharedWalletService

    svc = SharedWalletService()
    svc.update(total_balance=999.0, available_balance=999.0, positions=[{"symbol": "X"}])

    async def _reader(idx: int) -> dict:
        return svc.snapshot()

    async def _run():
        results = await asyncio.gather(*[_reader(i) for i in range(10)])
        for r in results:
            assert r["total_balance"] == 999.0
            assert r["positions"] == [{"symbol": "X"}]

    asyncio.run(_run())
