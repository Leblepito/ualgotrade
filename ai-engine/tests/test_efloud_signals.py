"""Contract tests for efloud signal pipeline.

These tests pin down the interface and dataclass shapes; the full 4-TF
confluence algorithm is ported in a follow-up commit (efloud-bot/
engine/signals.py — 272 lines + smc.py + confluence.py dependencies).
"""

import pytest


class TestSignalResult:
    def test_dataclass_fields_present(self):
        from src.services.bot.efloud.signals import SignalResult

        sig = SignalResult(
            symbol="BTCUSDT",
            direction="long",
            confluence_score=72,
            entry_price=50000.0,
            stop_loss=49000.0,
            take_profit_1=52000.0,
            take_profit_2=54000.0,
            risk_reward=2.0,
            timestamp_ms=1700000000000,
            reasons=["HTF bias", "MTF CHoCH", "OB tap"],
        )
        assert sig.symbol == "BTCUSDT"
        assert sig.direction == "long"
        assert sig.confluence_score == 72
        assert sig.risk_reward == 2.0
        assert len(sig.reasons) == 3

    def test_short_direction_supported(self):
        from src.services.bot.efloud.signals import SignalResult

        sig = SignalResult(
            symbol="ETHUSDT",
            direction="short",
            confluence_score=60,
            entry_price=3000.0,
            stop_loss=3060.0,
            take_profit_1=2900.0,
            take_profit_2=2800.0,
            risk_reward=2.5,
            timestamp_ms=1700000000000,
            reasons=["bearish OB"],
        )
        assert sig.direction == "short"


class TestComputeSignalContract:
    def test_returns_none_for_empty_ohlcv(self):
        """compute_signal must reject empty input gracefully (no exception)."""
        from src.services.bot.efloud.config import EfloudConfig
        from src.services.bot.efloud.signals import compute_signal

        result = compute_signal(symbol="BTCUSDT", ohlcv_by_tf={}, config=EfloudConfig())
        assert result is None

    def test_returns_none_when_below_min_confluence(self):
        """If computed confluence is below config.min_confluence, return None."""
        from src.services.bot.efloud.config import EfloudConfig
        from src.services.bot.efloud.signals import compute_signal

        # Skeleton implementation returns None until full pipeline ports.
        # When ported, this fixture should produce a low-confluence scenario.
        cfg = EfloudConfig(min_confluence=99)  # nearly impossible threshold
        result = compute_signal(
            symbol="BTCUSDT",
            ohlcv_by_tf={"4h": [], "1h": [], "15m": []},
            config=cfg,
        )
        assert result is None

    def test_signature_accepts_expected_kwargs(self):
        """Defensive contract: caller passes symbol + ohlcv_by_tf + config."""
        import inspect
        from src.services.bot.efloud.signals import compute_signal

        sig = inspect.signature(compute_signal)
        params = set(sig.parameters.keys())
        assert {"symbol", "ohlcv_by_tf", "config"}.issubset(params)


def _make_klines(rows: list[tuple[float, float, float, float]], start_ms: int = 1_700_000_000_000, step_ms: int = 60_000):
    """Build a Binance-style kline list: [open_time, open, high, low, close, volume, ...]."""
    return [
        [start_ms + i * step_ms, o, h, l, c, 0]
        for i, (o, h, l, c) in enumerate(rows)
    ]


class TestKlineToDF:
    def test_ohlcv_to_df_extracts_ohlc_columns(self):
        from src.services.bot.efloud.signals import _ohlcv_to_df

        klines = _make_klines([(1.0, 2.0, 0.5, 1.5), (1.5, 2.5, 1.0, 2.0)])
        df = _ohlcv_to_df(klines)

        assert list(df.columns) == ["open", "high", "low", "close"]
        assert len(df) == 2
        assert df["open"].iloc[0] == 1.0
        assert df["close"].iloc[1] == 2.0

    def test_ohlcv_to_df_handles_empty(self):
        from src.services.bot.efloud.signals import _ohlcv_to_df

        df = _ohlcv_to_df([])
        assert len(df) == 0
        assert set(df.columns) == {"open", "high", "low", "close"}


class TestComputeSignalIntegration:
    def test_returns_empty_list_with_insufficient_htf(self):
        """Below 30 HTF bars → no signal possible (analyze can't form trend)."""
        from src.services.bot.efloud.config import EfloudConfig
        from src.services.bot.efloud.signals import compute_signals

        klines = _make_klines([(100, 101, 99, 100)] * 10)
        result = compute_signals(
            symbol="BTCUSDT",
            ohlcv_by_tf={"4h": klines, "1h": klines, "15m": klines},
            config=EfloudConfig(),
        )
        assert result == []

    def test_returns_empty_list_when_tf_keys_missing(self):
        from src.services.bot.efloud.config import EfloudConfig
        from src.services.bot.efloud.signals import compute_signals

        result = compute_signals(
            symbol="BTCUSDT",
            ohlcv_by_tf={"4h": []},  # missing 1h, 15m
            config=EfloudConfig(),
        )
        assert result == []

    def test_compute_signal_picks_highest_confluence(self, monkeypatch):
        """When multiple candidates exist, compute_signal returns the max confluence."""
        from src.services.bot.efloud import signals as signals_mod
        from src.services.bot.efloud.signals import SignalResult, compute_signal
        from src.services.bot.efloud.config import EfloudConfig

        fake = [
            SignalResult(
                symbol="BTCUSDT", direction="long", confluence_score=60,
                entry_price=100.0, stop_loss=98.0,
                take_profit_1=104.0, take_profit_2=106.0, risk_reward=2.0,
                timestamp_ms=1700000000000, reasons=["a"],
            ),
            SignalResult(
                symbol="BTCUSDT", direction="long", confluence_score=85,
                entry_price=100.0, stop_loss=98.0,
                take_profit_1=104.0, take_profit_2=106.0, risk_reward=2.0,
                timestamp_ms=1700000000000, reasons=["b"],
            ),
        ]
        monkeypatch.setattr(signals_mod, "compute_signals", lambda **_: fake)

        result = compute_signal(
            symbol="BTCUSDT",
            ohlcv_by_tf={"4h": [], "1h": [], "15m": []},
            config=EfloudConfig(),
        )
        assert result is not None
        assert result.confluence_score == 85

    def test_to_signal_result_maps_efloud_signal(self):
        """Internal adapter: efloud Signal (LONG/sl/tp1/rr1) → SignalResult."""
        from src.services.bot.efloud.signals import _to_signal_result, _EfloudSignal

        sig = _EfloudSignal(
            direction="LONG", entry=100.0, sl=98.0, tp1=104.0, tp2=106.0,
            rr1=2.0, rr2=3.0, confluence=72, reasons=["x"],
            timestamp="1700000000000",
        )
        result = _to_signal_result("ETHUSDT", sig)

        assert result.symbol == "ETHUSDT"
        assert result.direction == "long"
        assert result.confluence_score == 72
        assert result.entry_price == 100.0
        assert result.stop_loss == 98.0
        assert result.take_profit_1 == 104.0
        assert result.take_profit_2 == 106.0
        assert result.risk_reward == 2.0
        assert result.timestamp_ms == 1700000000000
        assert result.reasons == ["x"]

    def test_to_signal_result_short_direction(self):
        from src.services.bot.efloud.signals import _to_signal_result, _EfloudSignal

        sig = _EfloudSignal(
            direction="SHORT", entry=200.0, sl=204.0, tp1=192.0, tp2=188.0,
            rr1=2.0, rr2=3.0, confluence=60, reasons=[],
            timestamp="0",
        )
        result = _to_signal_result("XRPUSDT", sig)
        assert result.direction == "short"
