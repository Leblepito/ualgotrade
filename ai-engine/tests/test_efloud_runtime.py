"""Tests for efloud runtime helpers (per-cycle scan plumbing)."""

import pytest
from src.services.bot.efloud import EfloudConfig


@pytest.mark.asyncio
class TestFetchOhlcvForSymbol:
    async def test_fetches_required_timeframes(self, monkeypatch):
        """Helper fetches HTF + MTF + entry timeframes for the symbol."""
        calls = []

        async def fake_get(symbol, interval, limit=200):
            calls.append((symbol, interval, limit))
            # Return dict-per-candle (matches binance_ws contract)
            return [
                {
                    "open_time": i * 1000,
                    "open": 1.0,
                    "high": 2.0,
                    "low": 0.5,
                    "close": 1.5,
                    "volume": 100.0,
                    "close_time": i * 1000 + 999,
                }
                for i in range(50)
            ]

        monkeypatch.setattr(
            "src.services.bot.efloud._runtime.get_recent_candles", fake_get
        )

        from src.services.bot.efloud._runtime import fetch_ohlcv_for_symbol

        cfg = EfloudConfig()
        out = await fetch_ohlcv_for_symbol("BTCUSDT", cfg)

        # Should fetch HTF + MTF + entry (daily is optional but EfloudConfig
        # has a default daily="1d" so it WILL be fetched too)
        intervals_called = {iv for (_s, iv, _l) in calls}
        assert cfg.htf in intervals_called
        assert cfg.mtf in intervals_called
        assert cfg.entry in intervals_called
        # All requests for the same symbol
        assert all(s == "BTCUSDT" for (s, _iv, _l) in calls)

    async def test_returns_kline_list_format_compatible_with_signals(self, monkeypatch):
        """Output must be list-of-lists (Binance kline shape), not list-of-dicts.

        The efloud signal pipeline's _ohlcv_to_df accesses k[0]..k[5] by
        positional index, so the helper must convert from binance_ws's
        dict-per-candle output to the raw list-per-candle shape.
        """
        async def fake_get(symbol, interval, limit=200):
            return [
                {
                    "open_time": 1000,
                    "open": 1.1,
                    "high": 2.2,
                    "low": 0.5,
                    "close": 1.5,
                    "volume": 100.0,
                    "close_time": 1999,
                }
            ]

        monkeypatch.setattr(
            "src.services.bot.efloud._runtime.get_recent_candles", fake_get
        )

        from src.services.bot.efloud._runtime import fetch_ohlcv_for_symbol

        out = await fetch_ohlcv_for_symbol("BTCUSDT", EfloudConfig())

        # Each timeframe maps to a list of klines (each kline = list of fields)
        for tf, klines in out.items():
            assert isinstance(klines, list), f"{tf} value not a list"
            if klines:
                k = klines[0]
                assert isinstance(k, list), f"{tf}[0] not a list, got {type(k).__name__}"
                # Positional access works
                assert k[0] == 1000  # open_time
                assert k[1] == 1.1  # open
                assert k[2] == 2.2  # high
                assert k[3] == 0.5  # low
                assert k[4] == 1.5  # close
                assert k[5] == 100.0  # volume

    async def test_partial_fetch_failure_returns_partial_dict(self, monkeypatch):
        """If one timeframe fetch fails, the others still succeed.

        Use case: rate-limited on a single timeframe shouldn't kill the cycle.
        Helper should log a warning per failure but return what it has.
        """
        cfg = EfloudConfig()

        async def fake_get(symbol, interval, limit=200):
            if interval == cfg.entry:
                raise RuntimeError("upstream rate limit")
            return [{"open_time": 1, "open": 1, "high": 2, "low": 0, "close": 1, "volume": 10, "close_time": 2}]

        monkeypatch.setattr(
            "src.services.bot.efloud._runtime.get_recent_candles", fake_get
        )

        from src.services.bot.efloud._runtime import fetch_ohlcv_for_symbol

        out = await fetch_ohlcv_for_symbol("BTCUSDT", cfg)

        # Other timeframes should be present; entry timeframe missing or empty
        assert cfg.htf in out
        assert cfg.mtf in out
        assert out.get(cfg.entry, []) == [] or cfg.entry not in out

    async def test_total_failure_returns_empty_dict(self, monkeypatch):
        """If every fetch raises, return {} so caller can short-circuit cleanly."""
        async def fake_get(symbol, interval, limit=200):
            raise RuntimeError("every endpoint down")

        monkeypatch.setattr(
            "src.services.bot.efloud._runtime.get_recent_candles", fake_get
        )

        from src.services.bot.efloud._runtime import fetch_ohlcv_for_symbol

        out = await fetch_ohlcv_for_symbol("BTCUSDT", EfloudConfig())
        # Either {} or all values empty lists is acceptable as "no usable data".
        assert all(len(v) == 0 for v in out.values()) or out == {}

    async def test_uses_provided_limit(self, monkeypatch):
        """Caller can override candle limit per call (default 200)."""
        captured = {}

        async def fake_get(symbol, interval, limit=200):
            captured.setdefault(interval, limit)
            return []

        monkeypatch.setattr(
            "src.services.bot.efloud._runtime.get_recent_candles", fake_get
        )

        from src.services.bot.efloud._runtime import fetch_ohlcv_for_symbol

        await fetch_ohlcv_for_symbol("BTCUSDT", EfloudConfig(), limit=300)
        assert all(v == 300 for v in captured.values())
