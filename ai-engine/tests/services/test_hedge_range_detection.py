"""Tests for enhanced range detection: dynamic ATR threshold + OB/FVG S/R adjustment."""


def _make_candle(open_: float, high: float, low: float, close: float):
    """Return a Binance-style kline list (index 1=open,2=high,3=low,4=close)."""
    return [0, str(open_), str(high), str(low), str(close), "0", 0, "0", 0, "0", "0", "0"]


def _make_bot():
    """Create a minimal HedgeBot for unit tests without triggering __init__ side-effects."""
    from src.services.hedge_bot import HedgeBot, HedgeBotConfig

    bot = HedgeBot.__new__(HedgeBot)
    bot.config = HedgeBotConfig()
    bot.active_hedges = []
    bot.closed_hedges = []
    bot._sr_cache = {}
    bot._current_regime = None
    return bot


def test_dynamic_touch_threshold_high_vol():
    """High-volatility candles (ATR ~5%) should produce threshold > 0.003."""
    from src.services.hedge_bot import HedgeBot

    bot = _make_bot()
    # 20 candles with large swings (~5% range each) around price 100
    candles = []
    for i in range(20):
        base = 100
        candles.append(_make_candle(base, base + 5, base - 5, base))

    threshold = bot._dynamic_touch_threshold(candles)
    assert threshold > 0.003, f"Expected > 0.003 for high vol, got {threshold}"
    assert threshold <= 0.01, f"Expected <= 0.01 (clamped), got {threshold}"


def test_dynamic_touch_threshold_low_vol():
    """Low-volatility candles (ATR ~0.5%) should produce threshold < 0.003."""
    from src.services.hedge_bot import HedgeBot

    bot = _make_bot()
    # 20 candles with tiny swings (~0.5% range) around price 100
    candles = []
    for i in range(20):
        base = 100
        candles.append(_make_candle(base, base + 0.25, base - 0.25, base))

    threshold = bot._dynamic_touch_threshold(candles)
    assert threshold < 0.003, f"Expected < 0.003 for low vol, got {threshold}"
    assert threshold >= 0.001, f"Expected >= 0.001 (clamped), got {threshold}"


def test_dynamic_threshold_fallback():
    """Fewer than 14 candles should return config default sr_touch_threshold."""
    from src.services.hedge_bot import HedgeBot

    bot = _make_bot()
    bot.config.sr_touch_threshold = 0.005  # custom default

    candles = [_make_candle(100, 101, 99, 100) for _ in range(10)]  # only 10

    threshold = bot._dynamic_touch_threshold(candles)
    assert threshold == 0.005, f"Expected fallback 0.005, got {threshold}"


def test_range_uses_ob_fvg_as_sr():
    """OB/FVG zones should adjust support/resistance from base S/R."""
    from src.services.hedge_bot import HedgeBot

    bot = _make_bot()

    # Build 25 candles: support ~95, resistance ~105, price ~100
    candles = []
    for i in range(25):
        candles.append(_make_candle(100, 105, 95, 100))

    base_sr = bot._calculate_sr(candles)
    assert base_sr is not None
    base_support = base_sr["support"]
    base_resistance = base_sr["resistance"]

    # Bullish OB near support → should pull support down
    ob_zones = [
        {"type": "bullish", "low": 93.0, "high": 95.5, "mitigated": False},
    ]
    # Bearish FVG above resistance → should push resistance up
    fvg_zones = [
        {"type": "bearish", "low": 106.0, "high": 108.0, "filled": False},
    ]

    support, resistance = bot._calculate_sr_enhanced(candles, ob_zones=ob_zones, fvg_zones=fvg_zones)

    assert support < base_support, f"OB should lower support: {support} vs base {base_support}"
    assert resistance > base_resistance, f"FVG should raise resistance: {resistance} vs base {base_resistance}"
    assert support == 93.0, f"Support should be OB low 93.0, got {support}"
    assert resistance == 108.0, f"Resistance should be FVG high 108.0, got {resistance}"
